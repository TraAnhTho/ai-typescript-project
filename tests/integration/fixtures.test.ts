import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(),
}));

import { DELETE, PATCH } from "@/app/api/fixtures/[id]/route";
import { GET, POST } from "@/app/api/fixtures/route";
import { POST as postPlan } from "@/app/api/plans/route";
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
  name: "入口の棚",
  kind: "shelf",
  tiers: 3,
  slotsPerTier: 4,
  wallSlots: 2,
  floorSlots: 2,
  note: "入口のすぐ右",
};

const post = (body: unknown) => POST(jsonRequest("/api/fixtures", body));

function manyFixtures(userId: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    userId,
    name: `場所 ${i}`,
    kind: "shelf",
    tiers: 1,
    slotsPerTier: 1,
  }));
}

beforeAll(async () => {
  ({ a, b } = await createTestUsers());
});

afterAll(async () => {
  await deleteTestUsers([a.id, b.id]);
});

beforeEach(async () => {
  await prisma.displayPlan.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
  await prisma.fixture.deleteMany({ where: { userId: { in: [a.id, b.id] } } });
  loginAs(a);
});

describe("/api/fixtures（ログインなし）", () => {
  it("GET も POST も 401 を返し、何も作られない", async () => {
    loginAs(null);

    const list = await GET();
    expect(list.status).toBe(401);
    expect(await list.json()).toEqual({ error: "ログインしてください。" });

    expect((await post(valid)).status).toBe(401);
    expect(await prisma.fixture.count({ where: { userId: { in: [a.id, b.id] } } })).toBe(0);
  });
});

describe("POST /api/fixtures", () => {
  it("201 で登録し、userId はログインしている人になる", async () => {
    const response = await post({ ...valid, userId: b.id });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject(valid);
    const row = await prisma.fixture.findUniqueOrThrow({ where: { id: body.id } });
    expect(row.userId).toBe(a.id);
  });

  it("壁と床を送らなければ 0 で保存される。メモは空でもよい", async () => {
    const response = await post({ name: "窓", kind: "window", tiers: 2, slotsPerTier: 3 });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ wallSlots: 0, floorSlots: 0, note: null });
  });

  it("種類ごとの範囲: 範囲の中は 201、外は 400", async () => {
    const cases: [object, number][] = [
      [{ kind: "shelf", tiers: 5, slotsPerTier: 6 }, 201],
      [{ kind: "shelf", tiers: 6, slotsPerTier: 6 }, 400],
      [{ kind: "shelf", tiers: 1, slotsPerTier: 7 }, 400],
      [{ kind: "table", tiers: 1, slotsPerTier: 8 }, 201],
      [{ kind: "table", tiers: 2, slotsPerTier: 3 }, 400],
      [{ kind: "table", tiers: 1, slotsPerTier: 9 }, 400],
      [{ kind: "window", tiers: 2, slotsPerTier: 6 }, 201],
      [{ kind: "window", tiers: 3, slotsPerTier: 6 }, 400],
      [{ kind: "window", tiers: 1, slotsPerTier: 7 }, 400],
      [{ kind: "shelf", tiers: 1, slotsPerTier: 1, wallSlots: 4, floorSlots: 4 }, 201],
      [{ kind: "shelf", tiers: 1, slotsPerTier: 1, wallSlots: 5 }, 400],
      [{ kind: "shelf", tiers: 1, slotsPerTier: 1, floorSlots: -1 }, 400],
    ];
    for (const [input, status] of cases) {
      const response = await post({ name: "場所", ...input });
      expect(response.status, JSON.stringify(input)).toBe(status);
    }
  });

  it("入力が正しくないと 400 で、項目ごとの理由を返し、何も作られない", async () => {
    const response = await post({
      name: "",
      kind: "table",
      tiers: 2,
      slotsPerTier: 1,
      wallSlots: 9,
      note: "あ".repeat(101),
    });

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.fieldErrors).toEqual({
      name: "名前を入れてください",
      tiers: "テーブルの段の数は 1 です",
      wallSlots: "壁の区画の数は 0 から 4 までです",
      note: "メモは 100 文字までです",
    });
    expect(await prisma.fixture.count({ where: { userId: a.id } })).toBe(0);
  });

  it("20 件あると 409 で、21 件目は増えない", async () => {
    await prisma.fixture.createMany({ data: manyFixtures(a.id, 20) });

    const response = await post(valid);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "陳列場所は 20 件まで登録できます。" });
    expect(await prisma.fixture.count({ where: { userId: a.id } })).toBe(20);
  });

  it("残り 1 件のとき、同時に登録しても 20 件を超えない", async () => {
    await prisma.fixture.createMany({ data: manyFixtures(a.id, 19) });

    const responses = await Promise.all([post(valid), post({ ...valid, name: "別の陳列場所" })]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await prisma.fixture.count({ where: { userId: a.id } })).toBe(20);
  });

  it("別のアカウントの陳列場所は 20 件に数えない", async () => {
    await prisma.fixture.createMany({ data: manyFixtures(b.id, 20) });

    expect((await post(valid)).status).toBe(201);
    expect(await prisma.fixture.count({ where: { userId: a.id } })).toBe(1);
  });
});

describe("GET /api/fixtures", () => {
  it("新しい順に返す", async () => {
    const names = ["一番目", "二番目", "三番目"];
    for (const name of names) {
      expect((await post({ ...valid, name })).status).toBe(201);
    }

    const body = await (await GET()).json();

    expect(body.fixtures.map((f: { name: string }) => f.name)).toEqual([...names].reverse());
    expect(Object.keys(body.fixtures[0]).sort()).toEqual(
      [
        "createdAt",
        "floorSlots",
        "id",
        "kind",
        "name",
        "note",
        "slotsPerTier",
        "tiers",
        "wallSlots",
      ].sort(),
    );
  });

  it("ほかの人の陳列場所は返らない", async () => {
    await post({ ...valid, name: "Aの棚" });
    loginAs(b);
    await post({ ...valid, name: "Bの棚" });

    const forB = (await (await GET()).json()).fixtures.map((f: { name: string }) => f.name);
    expect(forB).toEqual(["Bの棚"]);

    loginAs(a);
    const forA = (await (await GET()).json()).fixtures.map((f: { name: string }) => f.name);
    expect(forA).toEqual(["Aの棚"]);
  });
});

const NOT_FOUND = { error: "見つかりません。" };
const IN_USE = {
  delete: "この陳列場所は、保存した陳列計画で使われているので、削除できません。",
  kind: "この陳列場所は、保存した陳列計画で使われているので、種類を変えられません。",
  shrink:
    "この陳列場所は、保存した陳列計画で使われているので、段や区画の数を減らせません。数を増やすことはできます。",
};

function patchRequest(id: string | number, body: unknown) {
  return PATCH(
    new Request(`http://localhost/api/fixtures/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
}
const remove = (id: string | number) =>
  DELETE(new Request(`http://localhost/api/fixtures/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id: String(id) }),
  });
const seed = (userId: string, extra: Record<string, unknown> = {}) =>
  prisma.fixture.create({ data: { userId, ...valid, ...extra } });
const seedPlan = (userId: string, fixtureId: number) =>
  prisma.displayPlan.create({
    data: {
      userId,
      fixtureId,
      title: "計画",
      theme: "春",
      season: "spring",
      conceptName: "案",
      colors: ["pink"],
      mainProductId: 1,
      placements: [{ productId: 1, zone: "tier", tier: 1, slot: 1 }],
      decorations: [],
      reason: "理由",
    },
  });
const stored = (id: number) => prisma.fixture.findUniqueOrThrow({ where: { id } });

describe("PATCH /api/fixtures/{id}", () => {
  it("ログインしていないと 401 で、何も変わらない", async () => {
    const fixture = await seed(a.id);
    loginAs(null);
    const response = await patchRequest(fixture.id, valid);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "ログインしてください。" });
    expect(await stored(fixture.id)).toEqual(fixture);
  });

  it("使われていない陳列場所は、種類も数も自由に直せる。一覧にも出る", async () => {
    const fixture = await seed(a.id);
    const edit = {
      name: "窓の前",
      kind: "window",
      tiers: 1,
      slotsPerTier: 2,
      wallSlots: 0,
      floorSlots: 0,
      note: null,
    };

    const response = await patchRequest(fixture.id, edit);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: fixture.id, ...edit });
    expect((await (await GET()).json()).fixtures[0]).toMatchObject({ id: fixture.id, ...edit });
    expect(await stored(fixture.id)).toMatchObject(edit);
  });

  it("登録と同じ検査: 範囲の外・テーブルの段の数は 400 で、何も変わらない", async () => {
    const fixture = await seed(a.id);
    const response = await patchRequest(fixture.id, {
      ...valid,
      name: "",
      kind: "table",
      tiers: 2,
      wallSlots: 9,
    });
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors).toEqual({
      name: "名前を入れてください",
      tiers: "テーブルの段の数は 1 です",
      wallSlots: "壁の区画の数は 0 から 4 までです",
    });
    expect(await stored(fixture.id)).toEqual(fixture);
  });

  it("ほかの人の陳列場所は 404 で、直せない。ない番号と、数字でない番号も 404", async () => {
    const mine = await seed(a.id);
    loginAs(b);
    const response = await patchRequest(mine.id, { ...valid, name: "のっとり" });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await stored(mine.id)).toEqual(mine);

    expect((await patchRequest(2147483000, valid)).status).toBe(404);
    expect((await patchRequest("abc", valid)).status).toBe(404);
  });

  describe("保存した陳列計画で使われているとき", () => {
    // valid は 棚・3 段・4 区画・壁 2・床 2
    it.each([
      ["種類を変える", { kind: "window", tiers: 2, slotsPerTier: 4 }, IN_USE.kind],
      ["段の数を減らす", { tiers: 2 }, IN_USE.shrink],
      ["1 段の区画の数を減らす", { slotsPerTier: 3 }, IN_USE.shrink],
      ["壁の区画の数を減らす", { wallSlots: 1 }, IN_USE.shrink],
      ["床の区画の数を減らす", { floorSlots: 1 }, IN_USE.shrink],
    ])("%s と 409 で、理由が返り、何も変わらない", async (_, change, reason) => {
      const fixture = await seed(a.id);
      await seedPlan(a.id, fixture.id);

      const response = await patchRequest(fixture.id, { ...valid, name: "名前も直す", ...change });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: reason });
      expect(await stored(fixture.id)).toEqual(fixture);
    });

    it("名前、メモ、数を増やすことは、できる", async () => {
      const fixture = await seed(a.id, { tiers: 2, wallSlots: 1, floorSlots: 1 });
      await seedPlan(a.id, fixture.id);

      const edit = {
        name: "直した名前",
        kind: "shelf",
        tiers: 4,
        slotsPerTier: 5,
        wallSlots: 3,
        floorSlots: 4,
        note: "直したメモ",
      };
      const response = await patchRequest(fixture.id, edit);

      expect(response.status).toBe(200);
      expect(await stored(fixture.id)).toMatchObject(edit);
    });

    it("名前とメモだけ直しても、できる（数は同じ）", async () => {
      const fixture = await seed(a.id);
      await seedPlan(a.id, fixture.id);
      const response = await patchRequest(fixture.id, { ...valid, name: "新しい名前", note: null });
      expect(response.status).toBe(200);
      expect(await stored(fixture.id)).toMatchObject({ name: "新しい名前", note: null });
    });

    it("入力が正しくないときは、使われていても 400（検査が先）", async () => {
      const fixture = await seed(a.id);
      await seedPlan(a.id, fixture.id);
      const response = await patchRequest(fixture.id, { ...valid, name: "" });
      expect(response.status).toBe(400);
    });
  });

  it("ほかの人の陳列計画では、使われているとは数えない（userId で絞る）", async () => {
    const fixture = await seed(a.id);
    const theirs = await seed(b.id);
    await seedPlan(b.id, theirs.id);

    const response = await patchRequest(fixture.id, { ...valid, kind: "window", tiers: 1 });

    expect(response.status).toBe(200);
    expect((await stored(fixture.id)).kind).toBe("window");
  });
});

describe("DELETE /api/fixtures/{id}", () => {
  it("ログインしていないと 401 で、消えない", async () => {
    const fixture = await seed(a.id);
    loginAs(null);
    expect((await remove(fixture.id)).status).toBe(401);
    expect(await prisma.fixture.count({ where: { id: fixture.id } })).toBe(1);
  });

  it("使われていない陳列場所は、204 で消える", async () => {
    const fixture = await seed(a.id);
    expect((await remove(fixture.id)).status).toBe(204);
    expect(await prisma.fixture.count({ where: { id: fixture.id } })).toBe(0);
    expect((await (await GET()).json()).fixtures).toEqual([]);
  });

  it("使われているときは 409 で、理由が返り、消えない", async () => {
    const fixture = await seed(a.id);
    await seedPlan(a.id, fixture.id);

    const response = await remove(fixture.id);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: IN_USE.delete });
    expect(await stored(fixture.id)).toEqual(fixture);
  });

  it("使っていた計画を消したあとは、消せる", async () => {
    const fixture = await seed(a.id);
    const plan = await seedPlan(a.id, fixture.id);
    await prisma.displayPlan.delete({ where: { id: plan.id } });
    expect((await remove(fixture.id)).status).toBe(204);
  });

  it("ほかの人の陳列場所は 404 で、消せない。ない番号と、数字でない番号も 404", async () => {
    const mine = await seed(a.id);
    loginAs(b);
    const response = await remove(mine.id);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual(NOT_FOUND);
    expect(await prisma.fixture.count({ where: { id: mine.id } })).toBe(1);

    expect((await remove(2147483000)).status).toBe(404);
    expect((await remove("abc")).status).toBe(404);
  });

  it("ほかの人の陳列計画では、使われているとは数えない", async () => {
    const fixture = await seed(a.id);
    const theirs = await seed(b.id);
    await seedPlan(b.id, theirs.id);
    expect((await remove(fixture.id)).status).toBe(204);
  });
});

describe("陳列計画の保存と、陳列場所の直し・削除が同時のとき", () => {
  it("削除と保存が同時でも、計画が残る陳列場所は消えない（500 にならない）", async () => {
    const fixture = await seed(a.id);
    const product = await prisma.product.create({
      data: {
        userId: a.id,
        name: "商品",
        kind: "candle",
        color: "red",
        season: "all",
        illustrationNo: 1,
      },
    });
    const body = {
      fixtureId: fixture.id,
      theme: "春",
      season: "spring",
      title: "同時の計画",
      note: null,
      plan: {
        conceptName: "案",
        colors: ["pink"],
        mainProductId: product.id,
        placements: [{ productId: product.id, zone: "tier", tier: 1, slot: 1 }],
        decorations: [],
        reason: "理由",
      },
    };

    const [saved, removed] = await Promise.all([
      postPlan(jsonRequest("/api/plans", body)),
      remove(fixture.id),
    ]);

    // 保存が先なら（201, 409）、削除が先なら（404, 204）。500 にはならない
    expect([`${saved.status},${removed.status}`]).toEqual([
      expect.stringMatching(/^(201,409|404,204)$/),
    ]);
    const plans = await prisma.displayPlan.count({ where: { fixtureId: fixture.id } });
    const exists = await prisma.fixture.count({ where: { id: fixture.id } });
    expect(plans > 0).toBe(exists === 1);
    await prisma.product.deleteMany({ where: { id: product.id } });
  });
});
