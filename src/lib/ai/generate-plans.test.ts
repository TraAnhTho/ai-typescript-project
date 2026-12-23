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

const aiPlan = (overrides = {}) => ({
  conceptName: "案",
  colors: ["red"],
  mainProductId: 1,
  placements: [tier(1, 1, 1)],
  decorations: [],
  reason: "理由",
  ...overrides,
});

const goodOutput = () => ({
  plans: [
    aiPlan(),
    aiPlan({ placements: [tier(1, 1, 2), { productId: 11, zone: "wall", tier: null, slot: 1 }] }),
    aiPlan({ placements: [tier(1, 2, 1)] }),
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

  it("登録商品が 1 件だけのときは、同じ商品を 2 回置いた案を返さない", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    const output = {
      plans: [
        aiPlan(),
        aiPlan({ placements: [tier(1, 1, 2), tier(1, 1, 3)] }),
        aiPlan({ placements: [tier(1, 2, 1)] }),
      ],
    };
    parse.mockResolvedValue({ output_parsed: output });
    await expect(generatePlans({ ...input, products: [input.products[0]] })).rejects.toThrow(
      "登録商品が 1 件のとき",
    );
  });

  it("OpenAI は 1 回だけ呼ぶ。tier が null の置き場所は、tier を外して返す", async () => {
    vi.mocked(isAiMock).mockReturnValue(false);
    parse.mockResolvedValue({ output_parsed: goodOutput() });

    const plans = await generatePlans(input);

    expect(parse).toHaveBeenCalledTimes(1);
    const args = parse.mock.calls[0][0];
    expect(args.model).toBe("test-model");
    expect(args.input).toContain("バレンタイン");
    expect(args.instructions).toContain("陳列");
    expect(args.text.format.type).toBe("json_schema");
    expect(plans[1].placements[1]).toEqual({ productId: 11, zone: "wall", slot: 1 });
    expect("tier" in plans[1].placements[1]).toBe(false);
  });

  describe("壁の区画（出力の検査 14）", () => {
    // VALENTINE_PRODUCTS の形: 7 マグカップ、8 小さなお皿、10 ノート、11 カード
    const MUG = 7;
    const PLATE = 8;
    const NOTEBOOK = 10;
    const CARD = 11;
    const withWall = (productId: number | null) => {
      const out = goodOutput();
      out.plans[1] = aiPlan({
        placements: [
          tier(1, 1, 2),
          ...(productId === null ? [] : [{ productId, zone: "wall", tier: null, slot: 1 }]),
        ],
      });
      return out;
    };

    beforeEach(() => {
      vi.mocked(isAiMock).mockReturnValue(false);
    });

    it("AI がお皿を壁に置くと AiOutputError。呼び直さない", async () => {
      parse.mockResolvedValue({ output_parsed: withWall(PLATE) });
      const error = await generatePlans(input).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AiOutputError);
      expect((error as Error).message).toContain("案 2");
      expect((error as Error).message).toContain("小さなお皿");
      expect(parse).toHaveBeenCalledTimes(1);
    });

    it("AI がマグカップを壁に置いても AiOutputError", async () => {
      parse.mockResolvedValue({ output_parsed: withWall(MUG) });
      await expect(generatePlans(input)).rejects.toThrow(/マグカップ/);
    });

    it("AI がノートを壁に置いても AiOutputError（ノートは壁にかけられない）", async () => {
      parse.mockResolvedValue({ output_parsed: withWall(NOTEBOOK) });
      await expect(generatePlans(input)).rejects.toBeInstanceOf(AiOutputError);
    });

    it("カードを壁に置く案、壁が空の案は、正しい", async () => {
      parse.mockResolvedValue({ output_parsed: withWall(CARD) });
      await expect(generatePlans(input)).resolves.toHaveLength(3);
      parse.mockResolvedValue({ output_parsed: withWall(null) });
      await expect(generatePlans(input)).resolves.toHaveLength(3);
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
