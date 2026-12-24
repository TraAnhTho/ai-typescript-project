import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(),
}));

import {
  DELETE as deletePlan,
  GET as getPlan,
  PATCH as patchPlan,
} from "@/app/api/plans/[id]/route";
import { GET as listPlans, POST } from "@/app/api/plans/route";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../fixtures/valentine";
import { createTestUsers, deleteTestUsers, jsonRequest } from "./test-helpers";

type TestUser = { id: string; name: string; email: string };
let a: TestUser;
let b: TestUser;
let fixtureA: number;
let fixtureB: number;
let productsA: number[];
let productsB: number[];

const LIMIT = { error: "陳列計画は 20 件まで保存できます。" };
const NOT_FOUND = { error: "見つかりません。" };
const UNAUTHORIZED = { error: "ログインしてください。" };

function loginAs(user: TestUser | null) {
  vi.mocked(getCurrentUser).mockResolvedValue(
    user && { id: user.id, name: user.name, email: user.email },
  );
}

type PlanBody = {
  conceptName: string;
  colors: unknown;
  mainProductId: number;
  placements: unknown;
  decorations: unknown;
  reason: string;
};

// 選んだ 1 案（3 案ではなく、1 案だけ）。商品は、A さんの商品。
function validPlan(overrides: Partial<PlanBody> = {}): PlanBody {
  return {
    conceptName: "ハートの贈り物",
    colors: ["red", "gold"],
    mainProductId: productsA[0],
    placements: [
      { productId: productsA[0], zone: "tier", tier: 2, slot: 2 },
      { productId: productsA[4], zone: "tier", tier: 1, slot: 3 },
      { productId: productsA[1], zone: "wall", slot: 1 },
      { productId: productsA[5], zone: "floor", slot: 2 },
    ],
    decorations: ["flowers", "string_lights"],
    reason: "赤と金で、あたたかくまとめました。",
    ...overrides,
  };
}

function validBody(extra: Record<string, unknown> = {}, plan: Partial<PlanBody> = {}) {
  return {
    fixtureId: fixtureA,
    theme: "バレンタイン",
    season: "winter",
    title: "2月の入口の棚",
    note: "店長に確認する",
    plan: validPlan(plan),
    ...extra,
  };
}

const post = (body: unknown) => POST(jsonRequest("/api/plans", body));
const getOne = (id: string | number) =>
  getPlan(new Request(`http://localhost/api/plans/${id}`), {
    params: Promise.resolve({ id: String(id) }),
  });
const countPlans = (userId: string) => prisma.displayPlan.count({ where: { userId } });

async function seedProducts(userId: string) {
  const rows = await prisma.product.createManyAndReturn({
    data: VALENTINE_PRODUCTS.map((p) => ({
      userId,
      name: p.name,
      kind: p.kind,
      color: p.color,
      season: p.season,
      illustrationNo: p.illustrationNo,
    })),
    select: { id: true },
  });
  return rows.map((r) => r.id).sort((x, y) => x - y);
}
function seedPlans(userId: string, fixtureId: number, productId: number, count: number) {
  return prisma.displayPlan.createMany({
    data: Array.from({ length: count }, (_, i) => ({
      userId,
      fixtureId,
      title: `計画 ${i}`,
      theme: "春",
      season: "spring",
      conceptName: "案",
      colors: ["pink"],
      mainProductId: productId,
      placements: [{ productId, zone: "tier", tier: 1, slot: 1 }],
      decorations: [],
      reason: "理由",
    })),
  });
}

// 商品と陳列場所は 1 回だけ作る（テスト用のデータベースは遠いので、毎回作ると遅い）。
// テストごとに、陳列計画と、テストの中で足したものを消す。
beforeAll(async () => {
  ({ a, b } = await createTestUsers());
  fixtureA = (await prisma.fixture.create({ data: { userId: a.id, ...VALENTINE_FIXTURE } })).id;
  fixtureB = (
    await prisma.fixture.create({
      data: { userId: b.id, ...VALENTINE_FIXTURE, name: "Bさんの棚" },
    })
  ).id;
  productsA = await seedProducts(a.id);
  productsB = await seedProducts(b.id);
});

afterAll(async () => {
  await deleteTestUsers([a.id, b.id]);
});

beforeEach(async () => {
  const mine = { userId: { in: [a.id, b.id] } };
  await prisma.displayPlan.deleteMany({ where: mine });
  await prisma.fixture.deleteMany({ where: { ...mine, id: { notIn: [fixtureA, fixtureB] } } });
  await prisma.product.deleteMany({
    where: { ...mine, id: { notIn: [...productsA, ...productsB] } },
  });
  loginAs(a);
});
describe("/api/plans: ログインの確認", () => {
  it("GET・POST・GET /api/plans/{id} は、ログインしていないと 401", async () => {
    loginAs(null);
    const list = await listPlans();
    expect(list.status).toBe(401);
    expect(await list.json()).toEqual(UNAUTHORIZED);

    const created = await post(validBody());
    expect(created.status).toBe(401);
    expect(await created.json()).toEqual(UNAUTHORIZED);

    const one = await getOne(1);
    expect(one.status).toBe(401);
    expect(await one.json()).toEqual(UNAUTHORIZED);
    expect(await countPlans(a.id)).toBe(0);
  });
});

describe("POST /api/plans: 保存", () => {
  it("正しい 1 案だけ（3 案でなくてよい）を送ると 201 で保存され、1 行だけ作られる", async () => {
    const res = await post(validBody());
    expect(res.status).toBe(201);
    const { plan } = await res.json();
    expect(plan).toMatchObject({
      title: "2月の入口の棚",
      theme: "バレンタイン",
      season: "winter",
      note: "店長に確認する",
      conceptName: "ハートの贈り物",
      colors: ["red", "gold"],
      mainProductId: productsA[0],
      decorations: ["flowers", "string_lights"],
      reason: "赤と金で、あたたかくまとめました。",
      fixture: { id: fixtureA, name: VALENTINE_FIXTURE.name, kind: "shelf" },
    });
    expect(typeof plan.id).toBe("number");
    expect(plan.placements).toHaveLength(4);

    expect(await countPlans(a.id)).toBe(1);
    expect(await prisma.displayPlan.count({ where: { userId: b.id } })).toBe(0);
    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.userId).toBe(a.id);
    expect(row.fixtureId).toBe(fixtureA);
    expect(row.decorations).toEqual(["flowers", "string_lights"]);
    expect(row.colors).toEqual(["red", "gold"]);
    // 壁と床には tier を保存しない
    expect(row.placements).toEqual([
      { productId: productsA[0], zone: "tier", tier: 2, slot: 2 },
      { productId: productsA[4], zone: "tier", tier: 1, slot: 3 },
      { productId: productsA[1], zone: "wall", slot: 1 },
      { productId: productsA[5], zone: "floor", slot: 2 },
    ]);
  });

  it("メモがなくても保存できる（null）。飾りが 0 個でもよい。タイトルの前後の空白は取る", async () => {
    const res = await post(
      validBody({ note: undefined, title: "  春の棚  " }, { decorations: [] }),
    );
    expect(res.status).toBe(201);
    const { plan } = await res.json();
    expect(plan.note).toBeNull();
    expect(plan.title).toBe("春の棚");
    expect(plan.decorations).toEqual([]);
  });

  it("OpenAI の形（壁と床の tier が null）でも保存できる", async () => {
    const placements = [
      { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
      { productId: productsA[1], zone: "wall", tier: null, slot: 1 },
      { productId: productsA[5], zone: "floor", tier: null, slot: 1 },
    ];
    const res = await post(validBody({}, { placements }));
    expect(res.status).toBe(201);
    const { plan } = await res.json();
    expect(plan.placements[1]).toEqual({ productId: productsA[1], zone: "wall", slot: 1 });
  });

  it("壁にかけられない商品（小さなお皿）を壁に置いた案も、保存できる（壁の決まりは、生成だけ）", async () => {
    // VALENTINE_PRODUCTS の 8 番目（productsA[7]）は小さなお皿
    const placements = [
      { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
      { productId: productsA[7], zone: "wall", slot: 1 },
    ];
    const res = await post(validBody({}, { placements }));
    expect(res.status).toBe(201);
    const { plan } = await res.json();
    expect(plan.placements[1]).toEqual({ productId: productsA[7], zone: "wall", slot: 1 });
  });

  const badPlans: [string, () => Partial<PlanBody>][] = [
    [
      "ほかの人の商品",
      () => ({
        placements: [
          { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
          { productId: productsB[0], zone: "tier", tier: 1, slot: 2 },
        ],
      }),
    ],
    [
      "ない商品番号",
      () => ({
        placements: [
          { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
          { productId: 2147483000, zone: "tier", tier: 1, slot: 2 },
        ],
      }),
    ],
    [
      "範囲の外の区画（1 段の区画の数を超える）",
      () => ({ placements: [{ productId: productsA[0], zone: "tier", tier: 1, slot: 5 }] }),
    ],
    [
      "範囲の外の区画（段の数を超える）",
      () => ({ placements: [{ productId: productsA[0], zone: "tier", tier: 4, slot: 1 }] }),
    ],
    [
      "範囲の外の区画（壁）",
      () => ({ placements: [{ productId: productsA[0], zone: "wall", slot: 3 }] }),
    ],
    [
      "範囲の外の区画（床）",
      () => ({ placements: [{ productId: productsA[0], zone: "floor", slot: 3 }] }),
    ],
    [
      "区画の番号が 0",
      () => ({ placements: [{ productId: productsA[0], zone: "tier", tier: 1, slot: 0 }] }),
    ],
    [
      "同じ区画への重複",
      () => ({
        placements: [
          { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
          { productId: productsA[1], zone: "tier", tier: 1, slot: 1 },
        ],
      }),
    ],
    ["色表にない色", () => ({ colors: ["red", "ruby"] })],
    ["配色が 4 色", () => ({ colors: ["red", "gold", "white", "pink"] })],
    ["配色が 0 色", () => ({ colors: [] })],
    ["200 文字を超える理由", () => ({ reason: "あ".repeat(201) })],
    ["置かれていない主役の商品", () => ({ mainProductId: productsA[7] })],
    ["31 文字の案の名前", () => ({ conceptName: "あ".repeat(31) })],
    ["空の案の名前", () => ({ conceptName: "" })],
    ["置き場所が 0 件", () => ({ placements: [] })],
    [
      "wall に tier がある",
      () => ({ placements: [{ productId: productsA[0], zone: "wall", tier: 1, slot: 1 }] }),
    ],
    [
      "zone が表にない",
      () => ({ placements: [{ productId: productsA[0], zone: "ceiling", slot: 1 }] }),
    ],
    ["飾りが表にないキー", () => ({ decorations: ["balloons"] })],
    ["その陳列場所（棚）で使えない飾り", () => ({ decorations: ["table_runner"] })],
    [
      "飾りが 4 個",
      () => ({ decorations: ["flowers", "shelf_liner", "string_lights", "table_runner"] }),
    ],
    ["飾りの重なり", () => ({ decorations: ["flowers", "flowers"] })],
  ];

  it.each(badPlans)("%s を含む案は 400 で、何も保存されない", async (_, make) => {
    const res = await post(validBody({}, make()));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("入力を確かめてください。");
    expect(json.fieldErrors.plan).toBe(
      "選んだ案の内容が正しくありません。もう一度、案を作ってください。",
    );
    expect(await countPlans(a.id)).toBe(0);
  });

  it("テーブルの陳列場所では、テーブルランナーは使え、棚のしき紙は使えない", async () => {
    const table = await prisma.fixture.create({
      data: {
        userId: a.id,
        name: "テーブル",
        kind: "table",
        tiers: 1,
        slotsPerTier: 4,
        wallSlots: 0,
        floorSlots: 0,
      },
    });
    const placements = [{ productId: productsA[0], zone: "tier", tier: 1, slot: 1 }];
    const bad = await post(
      validBody({ fixtureId: table.id }, { placements, decorations: ["shelf_liner"] }),
    );
    expect(bad.status).toBe(400);
    const ok = await post(
      validBody({ fixtureId: table.id }, { placements, decorations: ["table_runner"] }),
    );
    expect(ok.status).toBe(201);
  });

  it("タイトルが空・空白だけ・51 文字、メモが 201 文字のときは 400（項目ごとの文）", async () => {
    const cases: [Record<string, unknown>, string, string][] = [
      [{ title: "" }, "title", "タイトルを入れてください"],
      [{ title: "   " }, "title", "タイトルを入れてください"],
      [{ title: "あ".repeat(51) }, "title", "タイトルは 50 文字までです"],
      [{ note: "あ".repeat(201) }, "note", "メモは 200 文字までです"],
      [{ theme: "" }, "theme", "テーマを入れてください"],
      [{ season: "冬" }, "season", "季節を選んでください"],
      [{ fixtureId: "x" }, "fixtureId", "陳列場所を選んでください"],
    ];
    for (const [extra, field, message] of cases) {
      const res = await post(validBody(extra));
      expect(res.status, JSON.stringify(extra)).toBe(400);
      expect((await res.json()).fieldErrors[field]).toBe(message);
    }
    // 50 文字のタイトルと 200 文字のメモは、ちょうど保存できる
    const edge = await post(validBody({ title: "あ".repeat(50), note: "あ".repeat(200) }));
    expect(edge.status).toBe(201);
    expect(await countPlans(a.id)).toBe(1);
  });

  it("本文が空・壊れている・案がないときも 400", async () => {
    for (const body of [
      {},
      { ...validBody(), plan: undefined },
      { ...validBody(), plan: { x: 1 } },
    ]) {
      const res = await post(body);
      expect(res.status).toBe(400);
    }
    const broken = await POST(
      new Request("http://localhost/api/plans", { method: "POST", body: "{not json" }),
    );
    expect(broken.status).toBe(400);
    expect(await countPlans(a.id)).toBe(0);
  });

  it("ほかの人の陳列場所、ない陳列場所は 404。何も保存されない", async () => {
    for (const fixtureId of [fixtureB, 2147483000]) {
      const res = await post(validBody({ fixtureId }));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual(NOT_FOUND);
    }
    expect(await countPlans(a.id)).toBe(0);
    expect(await countPlans(b.id)).toBe(0);
  });

  it("入力の誤り（400）は、陳列場所の確認（404）より先", async () => {
    const res = await post(validBody({ fixtureId: fixtureB, title: "" }));
    expect(res.status).toBe(400);
  });

  it("陳列計画が 20 件あるときは 409 で、21 件目は保存されない。ほかの人の計画は数えない", async () => {
    await seedPlans(b.id, fixtureB, productsB[0], 20);
    await seedPlans(a.id, fixtureA, productsA[0], 19);

    const last = await post(validBody({ title: "20 件目" }));
    expect(last.status).toBe(201);
    expect(await countPlans(a.id)).toBe(20);

    const over = await post(validBody({ title: "21 件目" }));
    expect(over.status).toBe(409);
    expect(await over.json()).toEqual(LIMIT);
    expect(await countPlans(a.id)).toBe(20);
    expect(await prisma.displayPlan.count({ where: { title: "21 件目" } })).toBe(0);

    // B さんは 20 件あるので、B さんも 409。A さんの件数は関係ない
    loginAs(b);
    const bPlan = validBody({ fixtureId: fixtureB });
    bPlan.plan = validPlan({
      mainProductId: productsB[0],
      placements: [{ productId: productsB[0], zone: "tier", tier: 1, slot: 1 }],
    });
    const bOver = await post(bPlan);
    expect(bOver.status).toBe(409);
  });

  it("19 件のときに同時に 2 回保存しても、20 件を超えない（1 件だけ 201、もう 1 件は 409）", async () => {
    await seedPlans(a.id, fixtureA, productsA[0], 19);
    const results = await Promise.all([post(validBody()), post(validBody())]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await countPlans(a.id)).toBe(20);
  });

  it("保存した陳列計画が使っている陳列場所は、データベースが消させない（Restrict）", async () => {
    await post(validBody());
    await expect(prisma.fixture.delete({ where: { id: fixtureA } })).rejects.toThrow();
  });
});

describe("GET /api/plans: 一覧", () => {
  it("自分の計画だけが、新しい順に返る。陳列場所の情報と、置かれた商品の情報つき", async () => {
    const ids: number[] = [];
    for (const title of ["一番古い", "真ん中", "一番新しい"]) {
      const res = await post(validBody({ title }));
      ids.push((await res.json()).plan.id);
    }
    loginAs(b);
    await post(
      validBody(
        { fixtureId: fixtureB, title: "B さんの計画" },
        {
          mainProductId: productsB[0],
          placements: [{ productId: productsB[0], zone: "tier", tier: 1, slot: 1 }],
        },
      ),
    );

    loginAs(a);
    const res = await listPlans();
    expect(res.status).toBe(200);
    const { plans } = await res.json();
    expect(plans.map((p: { title: string }) => p.title)).toEqual([
      "一番新しい",
      "真ん中",
      "一番古い",
    ]);
    expect(plans.map((p: { id: number }) => p.id)).toEqual([...ids].reverse());
    const [first] = plans;
    expect(first.fixture).toMatchObject({ id: fixtureA, name: VALENTINE_FIXTURE.name });
    expect(first.decorations).toEqual(["flowers", "string_lights"]);
    expect(first.placements).toHaveLength(4);
    expect(first.products.map((p: { id: number }) => p.id).sort()).toEqual(
      [productsA[0], productsA[1], productsA[4], productsA[5]].sort(),
    );
    // ほかの人の商品や計画は、入らない
    expect(JSON.stringify(plans)).not.toContain("B さんの計画");
    expect(JSON.stringify(plans)).not.toContain(String(productsB[0]));

    loginAs(b);
    const mine = await (await listPlans()).json();
    expect(mine.plans.map((p: { title: string }) => p.title)).toEqual(["B さんの計画"]);
  });

  it("1 件もないときは空の配列", async () => {
    const res = await listPlans();
    expect(await res.json()).toEqual({ plans: [] });
  });

  it("最大 20 件まで", async () => {
    await seedPlans(a.id, fixtureA, productsA[0], 20);
    const { plans } = await (await listPlans()).json();
    expect(plans).toHaveLength(20);
  });
});

describe("GET /api/plans/{id}: 詳細", () => {
  it("自分の計画は、計画、陳列場所の情報、自分の全商品が返る。保存した飾りも返る", async () => {
    const saved = await (await post(validBody())).json();
    const res = await getOne(saved.plan.id);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.plan).toMatchObject({
      id: saved.plan.id,
      title: "2月の入口の棚",
      decorations: ["flowers", "string_lights"],
      mainProductId: productsA[0],
      fixture: { id: fixtureA, name: VALENTINE_FIXTURE.name, kind: "shelf", tiers: 3 },
    });
    expect(json.products).toHaveLength(VALENTINE_PRODUCTS.length);
    expect(json.products.map((p: { id: number }) => p.id).sort()).toEqual([...productsA].sort());
  });

  it("商品が消されても、計画は返る（商品の一覧から、その商品がなくなる）", async () => {
    const extra = await prisma.product.create({
      data: {
        userId: a.id,
        name: "消す商品",
        kind: "candle",
        color: "red",
        season: "all",
        illustrationNo: 1,
      },
    });
    const placements = [
      { productId: extra.id, zone: "tier", tier: 1, slot: 1 },
      { productId: productsA[1], zone: "tier", tier: 1, slot: 2 },
    ];
    const saved = await (await post(validBody({}, { mainProductId: extra.id, placements }))).json();
    await prisma.product.delete({ where: { id: extra.id } });

    const json = await (await getOne(saved.plan.id)).json();
    expect(json.plan.mainProductId).toBe(extra.id);
    expect(json.plan.placements.some((p: { productId: number }) => p.productId === extra.id)).toBe(
      true,
    );
    expect(json.products.some((p: { id: number }) => p.id === extra.id)).toBe(false);
  });

  it("ほかの人の計画、ない番号、数字でない番号は 404（403 にはしない）", async () => {
    const saved = await (await post(validBody())).json();

    loginAs(b);
    for (const id of [saved.plan.id, 2147483000, "abc", "0", "-1", "1.5", "99999999999", "1e3"]) {
      const res = await getOne(id);
      expect(res.status, String(id)).toBe(404);
      expect(await res.json()).toEqual(NOT_FOUND);
    }

    loginAs(a);
    expect((await getOne(saved.plan.id)).status).toBe(200);
  });
});

const patchOne = (id: string | number, body: unknown) =>
  patchPlan(
    new Request(`http://localhost/api/plans/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
const deleteOne = (id: string | number) =>
  deletePlan(new Request(`http://localhost/api/plans/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id: String(id) }),
  });

function editBody(extra: Record<string, unknown> = {}) {
  return {
    title: "直したタイトル",
    note: "直したメモ",
    placements: [
      { productId: productsA[2], zone: "tier", tier: 3, slot: 4 },
      { productId: productsA[2], zone: "wall", slot: 2 },
    ],
    ...extra,
  };
}

async function savePlan() {
  const res = await post(validBody());
  return (await res.json()).plan as { id: number };
}

describe("PATCH /api/plans/{id}: 直す", () => {
  it("ログインしていないと 401。何も変わらない", async () => {
    const plan = await savePlan();
    loginAs(null);
    const res = await patchOne(plan.id, editBody());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual(UNAUTHORIZED);
    loginAs(a);
    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.title).toBe("2月の入口の棚");
  });

  it("タイトル、メモ、置き場所だけが変わる。同じ商品を複数の区画に置ける。飾りなどは変わらない", async () => {
    const plan = await savePlan();
    const before = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });

    const res = await patchOne(plan.id, editBody());
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.plan).toMatchObject({ id: plan.id, title: "直したタイトル", note: "直したメモ" });

    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.placements).toEqual([
      { productId: productsA[2], zone: "tier", tier: 3, slot: 4 },
      { productId: productsA[2], zone: "wall", slot: 2 },
    ]);
    expect(row.fixtureId).toBe(before.fixtureId);
    expect(row.theme).toBe(before.theme);
    expect(row.season).toBe(before.season);
    expect(row.conceptName).toBe(before.conceptName);
    expect(row.colors).toEqual(before.colors);
    expect(row.reason).toBe(before.reason);
    expect(row.decorations).toEqual(["flowers", "string_lights"]);
    expect(row.mainProductId).toBe(productsA[0]);

    const detail = await (await getOne(plan.id)).json();
    expect(detail.plan.title).toBe("直したタイトル");
  });

  it("主役の商品が置かれていなくても（置き場所が空でも）保存できる。主役の番号は残り、そのあとも直せる", async () => {
    const plan = await savePlan();
    const empty = await patchOne(plan.id, editBody({ note: "", placements: [] }));
    expect(empty.status).toBe(200);
    expect((await empty.json()).plan).toMatchObject({ note: null, placements: [] });

    const other = await patchOne(
      plan.id,
      editBody({ placements: [{ productId: productsA[3], zone: "floor", slot: 1 }] }),
    );
    expect(other.status).toBe(200);
    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.mainProductId).toBe(productsA[0]);

    const back = await patchOne(
      plan.id,
      editBody({ placements: [{ productId: productsA[0], zone: "tier", tier: 1, slot: 1 }] }),
    );
    expect(back.status).toBe(200);
  });

  it("ほかの人の計画、ない番号、数字でない番号は 404。ほかの人の計画は変わらない", async () => {
    const plan = await savePlan();
    loginAs(b);
    for (const id of [plan.id, 2147483000, "abc"]) {
      const res = await patchOne(id, {
        title: "B さんが直した",
        placements: [{ productId: productsB[0], zone: "tier", tier: 1, slot: 1 }],
      });
      expect(res.status, String(id)).toBe(404);
      expect(await res.json()).toEqual(NOT_FOUND);
    }
    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.title).toBe("2月の入口の棚");
    expect(row.userId).toBe(a.id);
  });

  const badEdits: [string, () => Record<string, unknown>][] = [
    [
      "ほかの人の商品番号",
      () => ({ placements: [{ productId: productsB[0], zone: "tier", tier: 1, slot: 1 }] }),
    ],
    [
      "ない商品番号",
      () => ({ placements: [{ productId: 2147483000, zone: "tier", tier: 1, slot: 1 }] }),
    ],
    [
      "範囲の外の区画（段の中）",
      () => ({ placements: [{ productId: productsA[0], zone: "tier", tier: 1, slot: 5 }] }),
    ],
    [
      "範囲の外の段",
      () => ({ placements: [{ productId: productsA[0], zone: "tier", tier: 4, slot: 1 }] }),
    ],
    [
      "範囲の外の区画（壁）",
      () => ({ placements: [{ productId: productsA[0], zone: "wall", slot: 3 }] }),
    ],
    [
      "範囲の外の区画（床）",
      () => ({ placements: [{ productId: productsA[0], zone: "floor", slot: 3 }] }),
    ],
    [
      "同じ区画への重複",
      () => ({
        placements: [
          { productId: productsA[0], zone: "tier", tier: 1, slot: 1 },
          { productId: productsA[1], zone: "tier", tier: 1, slot: 1 },
        ],
      }),
    ],
    ["置き場所がない", () => ({ placements: undefined })],
    ["タイトルが空", () => ({ title: "" })],
    ["タイトルが 51 文字", () => ({ title: "あ".repeat(51) })],
    ["メモが 201 文字", () => ({ note: "あ".repeat(201) })],
  ];

  it.each(badEdits)("%s は 400 で、何も変わらない", async (_, make) => {
    const plan = await savePlan();
    const res = await patchOne(plan.id, editBody(make()));
    expect(res.status).toBe(400);
    const row = await prisma.displayPlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(row.title).toBe("2月の入口の棚");
    expect(row.note).toBe("店長に確認する");
    expect(row.placements).toHaveLength(4);
  });

  it("本文が壊れているときも 400", async () => {
    const plan = await savePlan();
    const res = await patchPlan(
      new Request(`http://localhost/api/plans/${plan.id}`, { method: "PATCH", body: "{not json" }),
      { params: Promise.resolve({ id: String(plan.id) }) },
    );
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/plans/{id}: 消す", () => {
  it("ログインしていないと 401。消えない", async () => {
    const plan = await savePlan();
    loginAs(null);
    const res = await deleteOne(plan.id);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual(UNAUTHORIZED);
    expect(await countPlans(a.id)).toBe(1);
  });

  it("ほかの人の計画、ない番号は 404 で、消えない", async () => {
    const plan = await savePlan();
    loginAs(b);
    for (const id of [plan.id, 2147483000, "abc"]) {
      const res = await deleteOne(id);
      expect(res.status, String(id)).toBe(404);
      expect(await res.json()).toEqual(NOT_FOUND);
    }
    expect(await countPlans(a.id)).toBe(1);
  });

  it("自分の計画は 204 で消え、そのあとは 404。ほかの計画は残り、陳列場所と商品も残る", async () => {
    const first = await savePlan();
    const second = await savePlan();
    const res = await deleteOne(first.id);
    expect(res.status).toBe(204);
    expect(await countPlans(a.id)).toBe(1);
    expect((await getOne(first.id)).status).toBe(404);
    expect((await getOne(second.id)).status).toBe(200);
    expect((await deleteOne(first.id)).status).toBe(404);
    expect(await prisma.fixture.count({ where: { id: fixtureA } })).toBe(1);
    expect(await prisma.product.count({ where: { userId: a.id } })).toBe(productsA.length);
  });
});
