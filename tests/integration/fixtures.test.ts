import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(),
}));

import { GET, POST } from "@/app/api/fixtures/route";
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
