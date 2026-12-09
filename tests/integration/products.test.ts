import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  getCurrentUser: vi.fn(),
}));

import { GET, POST } from "@/app/api/products/route";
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
