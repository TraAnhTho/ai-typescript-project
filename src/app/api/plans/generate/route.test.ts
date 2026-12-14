import { APIConnectionError, APIConnectionTimeoutError, APIError } from "openai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../../../../tests/fixtures/valentine";
import { getModel } from "@/lib/ai/client";
import { findFixture } from "@/lib/fixtures";
import { listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { POST } from "./route";

const { parse } = vi.hoisted(() => ({ parse: vi.fn() }));

vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/fixtures", () => ({ findFixture: vi.fn() }));
vi.mock("@/lib/products", () => ({ listProducts: vi.fn() }));
vi.mock("@/lib/ai/client", () => ({
  getOpenAI: () => ({ responses: { parse } }),
  getModel: vi.fn(),
  isAiMock: () => false,
}));

const secret = "mock-secret-detail";
const failure = "案を作れませんでした。もう一度お試しください。";
const timeout = "AI の応答に時間がかかっています。もう一度お試しください。";

function request() {
  return new Request("http://localhost/api/plans/generate", {
    method: "POST",
    body: JSON.stringify({
      theme: "バレンタイン",
      fixtureId: 1,
      season: "winter",
      colorPreference: { mode: "auto" },
      featuredProductIds: [1],
    }),
  });
}

function output(overrides: object) {
  return {
    plans: [1, 2, 3].map((slot) => ({
      conceptName: `案 ${slot}`,
      colors: ["red"],
      mainProductId: 1,
      placements: [{ productId: 1, zone: "tier", tier: 1, slot }],
      decorations: [],
      reason: "主役を見せます。",
      ...overrides,
    })),
  };
}

beforeEach(() => {
  parse.mockReset();
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "user",
    name: "テスト",
    email: "test@example.com",
  });
  vi.mocked(findFixture).mockResolvedValue({
    ...VALENTINE_FIXTURE,
    id: 1,
    note: null,
    createdAt: new Date(0),
  });
  vi.mocked(listProducts).mockResolvedValue(
    VALENTINE_PRODUCTS.map((product) => ({ ...product, note: null, createdAt: new Date(0) })),
  );
  vi.mocked(getModel).mockReturnValue("test-model");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe("POST /api/plans/generate: DB や OpenAI に接続しない失敗の確認", () => {
  it("入力が不正なら項目の文を返し、SDK のリクエストを送らない", async () => {
    const res = await POST(
      new Request("http://localhost/api/plans/generate", {
        method: "POST",
        body: JSON.stringify({ theme: "" }),
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: "入力を確かめてください。",
      fieldErrors: { theme: "テーマを入れてください" },
    });
    expect(parse).not.toHaveBeenCalled();
  });

  it("陳列の希望が 200 文字を超えると 400 で、SDK のリクエストを送らない", async () => {
    const res = await POST(
      new Request("http://localhost/api/plans/generate", {
        method: "POST",
        body: JSON.stringify({
          theme: "バレンタイン",
          fixtureId: 1,
          season: "winter",
          colorPreference: { mode: "auto" },
          featuredProductIds: [1],
          displayRequest: "あ".repeat(201),
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: "入力を確かめてください。",
      fieldErrors: { displayRequest: "陳列の希望は 200 文字までです" },
    });
    expect(parse).not.toHaveBeenCalled();
  });

  it.each([
    ["時間切れ", new APIConnectionTimeoutError({ message: secret }), 504, timeout],
    ["接続エラー", new APIConnectionError({ cause: new Error(secret) }), 502, failure],
    [
      "API キーのエラー",
      new APIError(401, { message: secret, code: secret }, secret, new Headers()),
      502,
      failure,
    ],
    ["API の利用制限", new APIError(429, { message: secret }, secret, new Headers()), 502, failure],
    ["API の障害", new APIError(500, { message: secret }, secret, new Headers()), 502, failure],
  ])("%s は決まった文だけ返し、再試行しない", async (_, error, status, message) => {
    parse.mockRejectedValue(error);
    const res = await POST(request());
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: message });
    expect(parse).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });

  it.each([
    ["答えを読み取れない", null],
    ["形が合わない", { plans: [null, null, null] }],
    [
      "登録されていない商品",
      output({ placements: [{ productId: 999, zone: "tier", tier: 1, slot: 1 }] }),
    ],
    ["区画の範囲外", output({ placements: [{ productId: 1, zone: "tier", tier: 1, slot: 99 }] })],
    ["色表にない色", output({ colors: [secret] })],
    ["理由が長すぎる", output({ reason: secret.repeat(30) })],
  ])("%s ときは 502 になり、答えの内容は返さない", async (_, value) => {
    parse.mockResolvedValue({ output_parsed: value });
    const res = await POST(request());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: failure });
    expect(parse).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });

  it("モデルが未設定なら 502 になり、SDK のリクエストを送らない", async () => {
    vi.mocked(getModel).mockImplementationOnce(() => {
      throw new Error(secret);
    });
    const res = await POST(request());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: failure });
    expect(parse).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(secret);
  });
});
