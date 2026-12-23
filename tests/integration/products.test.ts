import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(),
}));

import {
  DELETE as deletePlan,
  GET as getPlan,
  PATCH as patchPlan,
} from "@/app/api/plans/[id]/route";
import { DELETE, PATCH } from "@/app/api/products/[id]/route";
import { GET, POST } from "@/app/api/products/route";
import { chooseIllustrationNo } from "@/lib/illustration";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { createTestUsers, deleteTestUsers, jsonRequest } from "./test-helpers";

type TestUser = { id: string; name: string; email: string };
let a: TestUser;
let b: TestUser;

function loginAs(user: TestUser | null) {
  vi.mocked(getCurrentUser).mockResolvedValue(
    user && { id: user.id, name: user.name, email: user.email },
  );
}

const valid = {
  name: "ローズのせっけん",
  kind: "bath_soap",
  color: "pink",
  season: "winter",
  note: "やさしい香り",
};

const post = (body: unknown) => POST(jsonRequest("/api/products", body));

function manyProducts(userId: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    userId,
    name: `商品 ${i}`,
    kind: "candle",
    color: "red",
    season: "all",
    illustrationNo: 1,
  }));
}

beforeAll(async () => {
  ({ a, b } = await createTestUsers());
});

afterAll(async () => {
  await deleteTestUsers([a.id, b.id]);
});

beforeEach(async () => {
  await prisma.product.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
  loginAs(a);
});

describe("/api/products（ログインなし）", () => {
  it("GET も POST も 401 を返し、何も作られない", async () => {
    loginAs(null);

    const list = await GET();
    expect(list.status).toBe(401);
    expect(await list.json()).toEqual({ error: "ログインしてください。" });

    const created = await post(valid);
    expect(created.status).toBe(401);
    expect(await prisma.product.count({ where: { userId: { in: [a.id, b.id] } } })).toBe(0);
  });
});

describe("POST /api/products", () => {
  it("201 で登録し、userId はログインしている人になる（送られた userId は使わない）", async () => {
    const response = await post({ ...valid, userId: b.id });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ ...valid, illustrationNo: expect.any(Number) });
    expect([1, 2]).toContain(body.illustrationNo);

    const row = await prisma.product.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.userId).toBe(a.id);
    expect(row.illustrationNo).toBe(body.illustrationNo);
  });

  it("メモがなくてもよい（null で保存される）", async () => {
    const response = await post({ ...valid, note: "" });
    expect(response.status).toBe(201);
    expect((await response.json()).note).toBeNull();
  });

  it("イラスト番号は保存され、一覧で何回読んでも同じ", async () => {
    const created = await (await post(valid)).json();
    const first = (await (await GET()).json()).products[0];
    const second = (await (await GET()).json()).products[0];
    expect(first.illustrationNo).toBe(created.illustrationNo);
    expect(second.illustrationNo).toBe(created.illustrationNo);
  });

  it("入力が正しくないと 400 で、項目ごとの理由を返し、何も作られない", async () => {
    const response = await post({
      name: "",
      kind: "furniture",
      color: "ruby",
      season: "monsoon",
      note: "あ".repeat(201),
    });

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBeTruthy();
    expect(body.fieldErrors).toEqual({
      name: "商品名を入れてください",
      kind: "種類を選んでください",
      color: "色を選んでください",
      season: "季節を選んでください",
      note: "メモは 200 文字までです",
    });
    expect(await prisma.product.count({ where: { userId: a.id } })).toBe(0);
  });

  it("名前が 31 文字だと 400、30 文字だと 201", async () => {
    const tooLong = await post({ ...valid, name: "あ".repeat(31) });
    expect(tooLong.status).toBe(400);
    expect((await tooLong.json()).fieldErrors.name).toBe("商品名は 30 文字までです");
    expect((await post({ ...valid, name: "あ".repeat(30) })).status).toBe(201);
  });

  it("JSON ではない本文も 400", async () => {
    const response = await POST(
      new Request("http://localhost/api/products", {
        method: "POST",
        body: "これは JSON ではない",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("50 件あると 409 で、51 件目は増えない", async () => {
    await prisma.product.createMany({ data: manyProducts(a.id, 50) });

    const response = await post(valid);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "商品は 50 件まで登録できます。" });
    expect(await prisma.product.count({ where: { userId: a.id } })).toBe(50);
  });

  it("49 件なら登録できて、そのあと 409 になる", async () => {
    await prisma.product.createMany({ data: manyProducts(a.id, 49) });
    expect((await post(valid)).status).toBe(201);
    expect((await post(valid)).status).toBe(409);
  });

  it("残り 1 件のとき、同時に登録しても 50 件を超えない", async () => {
    await prisma.product.createMany({ data: manyProducts(a.id, 49) });

    const responses = await Promise.all([post(valid), post({ ...valid, name: "別の商品" })]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await prisma.product.count({ where: { userId: a.id } })).toBe(50);
  });

  it("別のアカウントの商品は 50 件に数えない", async () => {
    await prisma.product.createMany({ data: manyProducts(b.id, 50) });

    const response = await post(valid);

    expect(response.status).toBe(201);
    expect(await prisma.product.count({ where: { userId: a.id } })).toBe(1);
    expect(await prisma.product.count({ where: { userId: b.id } })).toBe(50);
  });
});

describe("GET /api/products", () => {
  it("新しい順に返す", async () => {
    const names = ["一番目", "二番目", "三番目"];
    for (const name of names) {
      expect((await post({ ...valid, name })).status).toBe(201);
    }

    const body = await (await GET()).json();

    expect(body.products.map((p: { name: string }) => p.name)).toEqual([...names].reverse());
    expect(Object.keys(body.products[0]).sort()).toEqual(
      ["color", "createdAt", "id", "illustrationNo", "kind", "name", "note", "season"].sort(),
    );
  });

  it("ほかの人の商品は返らない", async () => {
    await post({ ...valid, name: "Aの商品" });
    loginAs(b);
    await post({ ...valid, name: "Bの商品" });

    const forB = (await (await GET()).json()).products.map((p: { name: string }) => p.name);
    expect(forB).toEqual(["Bの商品"]);

    loginAs(a);
    const forA = (await (await GET()).json()).products.map((p: { name: string }) => p.name);
    expect(forA).toEqual(["Aの商品"]);
  });

  it("最大 50 件まで返す", async () => {
    await prisma.product.createMany({ data: manyProducts(a.id, 50) });
    const body = await (await GET()).json();
    expect(body.products).toHaveLength(50);
  });
});

const NOT_FOUND = { error: "見つかりません。" };

function patchRequest(id: string | number, body: unknown) {
  return PATCH(
    new Request(`http://localhost/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
}
const remove = (id: string | number) =>
  DELETE(new Request(`http://localhost/api/products/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id: String(id) }),
  });
const seed = (userId: string, extra: Record<string, unknown> = {}) =>
  prisma.product.create({
    data: {
      userId,
      name: "元の商品",
      kind: "candle",
      color: "red",
      season: "all",
      illustrationNo: 1,
      ...extra,
    },
  });

describe("PATCH /api/products/{id}", () => {
  it("ログインしていないと 401 で、何も変わらない", async () => {
    const product = await seed(a.id);
    loginAs(null);
    const response = await patchRequest(product.id, valid);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "ログインしてください。" });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).toEqual(product);
  });

  it("直せて、一覧にも出る。種類が同じなら、イラスト番号はそのまま", async () => {
    // 名前から決まる番号の、反対の番号を入れておく（決め直されたら、気づける）
    const kept = 3 - chooseIllustrationNo("candle", "直した名前");
    const product = await seed(a.id, { illustrationNo: kept });

    const response = await patchRequest(product.id, {
      name: "直した名前",
      kind: "candle",
      color: "blue",
      season: "summer",
      note: "新しいメモ",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: product.id,
      name: "直した名前",
      kind: "candle",
      color: "blue",
      season: "summer",
      note: "新しいメモ",
      illustrationNo: kept,
    });
    const listed = (await (await GET()).json()).products[0];
    expect(listed).toMatchObject({ id: product.id, name: "直した名前", illustrationNo: kept });
  });

  it("種類を変えると、イラスト番号が決め直される", async () => {
    const expected = chooseIllustrationNo("sweets", "チョコの箱");
    const product = await seed(a.id, { illustrationNo: 3 - expected });

    const response = await patchRequest(product.id, {
      name: "チョコの箱",
      kind: "sweets",
      color: "brown",
      season: "winter",
      note: null,
    });

    expect(response.status).toBe(200);
    expect((await response.json()).illustrationNo).toBe(expected);
    const row = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(row.illustrationNo).toBe(expected);
  });

  it("illustrationNo と userId を送っても、使わない", async () => {
    const product = await seed(a.id, { illustrationNo: 2 });
    const response = await patchRequest(product.id, {
      ...valid,
      kind: "candle",
      illustrationNo: 1,
      userId: b.id,
    });
    expect(response.status).toBe(200);
    const row = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(row.illustrationNo).toBe(2);
    expect(row.userId).toBe(a.id);
  });

  it("入力が正しくないと 400 で、項目ごとの理由を返し、何も変わらない", async () => {
    const product = await seed(a.id);
    const response = await patchRequest(product.id, { ...valid, name: "", color: "ruby" });
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({
      name: "商品名を入れてください",
      color: "色を選んでください",
    });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).toEqual(product);
  });

  it("ほかの人の商品は 404 で、直せない。ない番号と、数字でない番号も 404", async () => {
    const mine = await seed(a.id);
    loginAs(b);

    const response = await patchRequest(mine.id, valid);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await prisma.product.findUniqueOrThrow({ where: { id: mine.id } })).toEqual(mine);

    expect((await patchRequest(2147483000, valid)).status).toBe(404);
    expect((await patchRequest("abc", valid)).status).toBe(404);
    expect((await patchRequest("0", valid)).status).toBe(404);
  });
});

describe("DELETE /api/products/{id}", () => {
  it("ログインしていないと 401 で、消えない", async () => {
    const product = await seed(a.id);
    loginAs(null);
    expect((await remove(product.id)).status).toBe(401);
    expect(await prisma.product.count({ where: { id: product.id } })).toBe(1);
  });

  it("204 で消える。一覧にも出ない", async () => {
    const product = await seed(a.id);
    const response = await remove(product.id);
    expect(response.status).toBe(204);
    expect(await prisma.product.count({ where: { id: product.id } })).toBe(0);
    expect((await (await GET()).json()).products).toEqual([]);
  });

  it("ほかの人の商品は 404 で、消せない。ない番号と、数字でない番号も 404", async () => {
    const mine = await seed(a.id);
    loginAs(b);
    const response = await remove(mine.id);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await prisma.product.count({ where: { id: mine.id } })).toBe(1);

    expect((await remove(2147483000)).status).toBe(404);
    expect((await remove("abc")).status).toBe(404);
  });
});

describe("保存した陳列計画に入っている商品を消す", () => {
  const getDetail = (id: number) =>
    getPlan(new Request(`http://localhost/api/plans/${id}`), {
      params: Promise.resolve({ id: String(id) }),
    });
  const patchPlanBody = (id: number, body: unknown) =>
    patchPlan(
      new Request(`http://localhost/api/plans/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id: String(id) }) },
    );

  afterEach(async () => {
    await prisma.displayPlan.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
    await prisma.fixture.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
  });

  async function seedPlan() {
    const fixture = await prisma.fixture.create({
      data: { userId: a.id, name: "棚", kind: "shelf", tiers: 2, slotsPerTier: 3, wallSlots: 1 },
    });
    const [main, other] = await Promise.all([
      seed(a.id, { name: "主役" }),
      seed(a.id, { name: "脇役", kind: "plush" }),
    ]);
    const plan = await prisma.displayPlan.create({
      data: {
        userId: a.id,
        fixtureId: fixture.id,
        title: "計画",
        theme: "春",
        season: "spring",
        conceptName: "案",
        colors: ["pink"],
        mainProductId: main.id,
        // 主役を 3 つの区画に置く
        placements: [
          { productId: main.id, zone: "wall", slot: 1 },
          { productId: main.id, zone: "tier", tier: 1, slot: 1 },
          { productId: main.id, zone: "tier", tier: 2, slot: 3 },
          { productId: other.id, zone: "tier", tier: 2, slot: 1 },
        ],
        decorations: [],
        reason: "理由",
      },
    });
    return { plan, main, other };
  }

  it("使われていても消せる。詳細のデータでは、その商品が見つからず、計画は残る", async () => {
    const { plan, main, other } = await seedPlan();

    expect((await remove(main.id)).status).toBe(204);

    const detail = await (await getDetail(plan.id)).json();
    expect(detail.products.map((p: { id: number }) => p.id)).toEqual([other.id]);
    expect(detail.plan.mainProductId).toBe(main.id);
    // 置き場所には番号だけが残る。画面は、商品がない区画を空として出す
    expect(
      detail.plan.placements.filter((p: { productId: number }) => p.productId === main.id),
    ).toHaveLength(3);
  });

  it("そのあとも、陳列計画を直して保存できる（主役を検査しない）。消された番号を送ると 400", async () => {
    const { plan, main, other } = await seedPlan();
    await remove(main.id);

    const saved = await patchPlanBody(plan.id, {
      title: "直した計画",
      note: null,
      placements: [{ productId: other.id, zone: "tier", tier: 2, slot: 1 }],
    });
    expect(saved.status).toBe(200);
    const body = await saved.json();
    expect(body.plan.title).toBe("直した計画");
    expect(body.plan.placements).toEqual([{ productId: other.id, zone: "tier", tier: 2, slot: 1 }]);
    expect(body.plan.mainProductId).toBe(main.id);

    const stale = await patchPlanBody(plan.id, {
      title: "古い番号",
      note: null,
      placements: [{ productId: main.id, zone: "wall", slot: 1 }],
    });
    expect(stale.status).toBe(400);
  });

  it("計画を消しても、商品は残る", async () => {
    const { plan, main } = await seedPlan();
    const response = await deletePlan(
      new Request(`http://localhost/api/plans/${plan.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: String(plan.id) }) },
    );
    expect(response.status).toBe(204);
    expect(await prisma.product.count({ where: { id: main.id } })).toBe(1);
  });
});
