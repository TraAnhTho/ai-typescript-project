import { beforeEach, describe, expect, it, vi } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../../tests/fixtures/valentine";

const parse = vi.fn();
vi.mock("@/lib/ai/client", () => ({
  getOpenAI: () => ({ responses: { parse } }),
  getModel: () => "test-model",
  isAiMock: vi.fn(),
}));

import { isAiMock } from "@/lib/ai/client";
import { AiOutputError } from "@/lib/ai/errors";
import type { GenerateInput } from "@/lib/plan";
import { generatePlans } from "./generate-plans";

const input: GenerateInput = {
  theme: "バレンタイン",
  season: "winter",
  colorPreference: { mode: "auto" },
  fixture: VALENTINE_FIXTURE,
  products: VALENTINE_PRODUCTS,
  featuredProductIds: [1],
};

const tier = (productId: number, t: number, slot: number) => ({
  productId,
  zone: "tier" as const,
  tier: t,
  slot,
});

const DECORATIONS = ["shelf_liner", "flowers", "lamp"];

// 主役 1（ローズの香りキャンドル）を 4 つ。段の区画 12 + 床 2 の 30〜50% は 5〜7 個
const aiPlan = (overrides = {}) => ({
  conceptName: "案",
  colors: ["red"],
  mainProductId: 1,
  placements: [tier(1, 1, 1), tier(1, 1, 2), tier(1, 1, 3), tier(1, 2, 1), tier(1, 2, 2)],
  decorations: DECORATIONS,
  reason: "理由",
  ...overrides,
});

const goodOutput = () => ({
  plans: [
    aiPlan(),
    aiPlan({
      placements: [tier(1, 2, 1), tier(1, 2, 2), tier(1, 2, 3), tier(1, 3, 1), tier(1, 3, 2)],
    }),
    aiPlan({
      placements: [tier(1, 1, 2), tier(1, 1, 3), tier(1, 1, 4), tier(1, 2, 3), tier(1, 2, 4)],
      decorations: ["flowers", "string_lights", "plant"],
    }),
  ],
});

beforeEach(() => {
  parse.mockReset();
  vi.mocked(isAiMock).mockReset();
});

describe("generatePlans", () => {
  it("モックのときは OpenAI を呼ばず、検査を通った 3 案を返す", async () => {
    vi.mocked(isAiMock).mockReturnValue(true);
    const plans = await generatePlans(input);
    expect(plans).toHaveLength(3);
    expect(parse).not.toHaveBeenCalled();
  });

  it("OpenAI は 1 回だけ呼ぶ。主役の商品だけを、商品の一覧に入れて渡す", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    parse.mockResolvedValue({ output_parsed: goodOutput() });

    const plans = await generatePlans(input);

    expect(plans).toHaveLength(3);
    expect(parse).toHaveBeenCalledTimes(1);
    const args = parse.mock.calls[0][0];
    expect(args.model).toBe("test-model");
    expect(args.input).toContain("バレンタイン");
    expect(args.input.match(/- id=/g)).toHaveLength(1);
    expect(args.instructions).toContain("陳列");
    expect(args.text.format.type).toBe("json_schema");
  });

  it("主役ではない商品を置いた案は、AiOutputError（検査 15）", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    const out = goodOutput();
    out.plans[0] = aiPlan({
      placements: [tier(1, 1, 1), tier(1, 1, 2), tier(1, 1, 3), tier(1, 2, 1), tier(3, 2, 2)],
    });
    parse.mockResolvedValue({ output_parsed: out });
    const error = await generatePlans(input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiOutputError);
    expect((error as Error).message).toContain("主役ではない商品が置かれています");
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("主役の数が区画の 30〜50% の範囲の外なら AiOutputError（検査 16）", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    for (const placements of [
      [tier(1, 1, 1)],
      [
        tier(1, 1, 1),
        tier(1, 1, 2),
        tier(1, 1, 3),
        tier(1, 2, 1),
        tier(1, 2, 2),
        tier(1, 2, 3),
        tier(1, 3, 1),
        tier(1, 3, 2),
      ],
    ]) {
      const out = goodOutput();
      out.plans[0] = aiPlan({ placements });
      parse.mockResolvedValue({ output_parsed: out });
      await expect(generatePlans(input)).rejects.toThrow("主役の商品の数が 5〜7 個の範囲の外");
    }
  });

  it("飾りが 3 個より少ない案は AiOutputError（検査 17）。多すぎる（7 個）案も落とす", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    const few = goodOutput();
    few.plans[1] = aiPlan({ ...few.plans[1], decorations: ["flowers", "lamp"] });
    parse.mockResolvedValue({ output_parsed: few });
    await expect(generatePlans(input)).rejects.toThrow("decorations は 3 個以上");

    const many = goodOutput();
    many.plans[1] = aiPlan({
      ...many.plans[1],
      decorations: ["flowers", "lamp", "plant", "frame", "basket", "ribbon", "string_lights"],
    });
    parse.mockResolvedValue({ output_parsed: many });
    await expect(generatePlans(input)).rejects.toBeInstanceOf(AiOutputError);
  });

  describe("壁の区画（出力の検査 14）", () => {
    // VALENTINE_PRODUCTS の形: 7 マグカップ、8 小さなお皿、10 ノート、11 カード
    const MUG = 7;
    const PLATE = 8;
    const NOTEBOOK = 10;
    const CARD = 11;
    // 主役は 1 と、壁に置く商品の 2 件。置く数は合計 5〜7 個（1 を 4 つ + もう 1 件を 1 つ）
    const withWall = (productId: number, onWall: boolean) => {
      const wallInput = { ...input, featuredProductIds: [1, productId] };
      const second = onWall
        ? { productId, zone: "wall" as const, tier: null, slot: 1 }
        : tier(productId, 3, 4);
      const out = goodOutput();
      out.plans = out.plans.map((plan) => ({
        ...plan,
        placements: [...plan.placements.slice(0, 4), tier(productId, 3, 3)],
      }));
      out.plans[1] = aiPlan({
        placements: [tier(1, 2, 1), tier(1, 2, 2), tier(1, 2, 3), tier(1, 3, 1), second],
      });
      return { wallInput, out };
    };

    beforeEach(() => {
      vi.mocked(isAiMock).mockReturnValue(false);
    });

    it("AI がお皿を壁に置くと AiOutputError。呼び直さない", async () => {
      const { wallInput, out } = withWall(PLATE, true);
      parse.mockResolvedValue({ output_parsed: out });
      const error = await generatePlans(wallInput).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AiOutputError);
      expect((error as Error).message).toContain("案 2");
      expect((error as Error).message).toContain("小さなお皿");
      expect(parse).toHaveBeenCalledTimes(1);
    });

    it("AI がマグカップを壁に置いても AiOutputError", async () => {
      const { wallInput, out } = withWall(MUG, true);
      parse.mockResolvedValue({ output_parsed: out });
      await expect(generatePlans(wallInput)).rejects.toThrow(/マグカップ/);
    });

    it("AI がノートを壁に置いても AiOutputError（ノートは壁にかけられない）", async () => {
      const { wallInput, out } = withWall(NOTEBOOK, true);
      parse.mockResolvedValue({ output_parsed: out });
      await expect(generatePlans(wallInput)).rejects.toBeInstanceOf(AiOutputError);
    });

    it("カードを壁に置く案、壁が空の案は、正しい。tier が null の置き場所は、tier を外して返す", async () => {
      const wall = withWall(CARD, true);
      parse.mockResolvedValue({ output_parsed: wall.out });
      const plans = await generatePlans(wall.wallInput);
      expect(plans).toHaveLength(3);
      expect(plans[1].placements).toContainEqual({ productId: CARD, zone: "wall", slot: 1 });
      expect(plans[1].placements.every((p) => !("tier" in p) || p.zone === "tier")).toBe(true);

      const empty = withWall(CARD, false);
      parse.mockResolvedValue({ output_parsed: empty.out });
      await expect(generatePlans(empty.wallInput)).resolves.toHaveLength(3);
    });
  });
  it("答えが読み取れないとき（output_parsed が null）は AiOutputError", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    parse.mockResolvedValue({ output_parsed: null });
    await expect(generatePlans(input)).rejects.toBeInstanceOf(AiOutputError);
  });

  it("モックでも、作れない入力（商品 1 件・区画 1 つ）は AiOutputError", async () => {
    vi.mocked(isAiMock).mockReturnValue(true);
    await expect(
      generatePlans({
        ...input,
        products: [VALENTINE_PRODUCTS[0]],
        fixture: {
          name: "小",
          kind: "shelf",
          tiers: 1,
          slotsPerTier: 1,
          wallSlots: 0,
          floorSlots: 0,
        },
      }),
    ).rejects.toBeInstanceOf(AiOutputError);
  });

  it("OpenAI の結果も、同じ検査で落とす（同じ配置が 2 つ）", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    const out = goodOutput();
    out.plans[2] = out.plans[0];
    parse.mockResolvedValue({ output_parsed: out });
    await expect(generatePlans(input)).rejects.toThrow(/同じ配置/);
  });
});
