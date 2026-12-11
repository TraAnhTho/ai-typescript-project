import { describe, expect, it } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../../../tests/fixtures/valentine";
import { COLOR_KEYS } from "@/lib/catalog";
import { AiOutputError } from "@/lib/ai/errors";
import {
  checkPlan,
  checkPlanSet,
  type GenerateInput,
  type GenerateProduct,
  type Plan,
} from "@/lib/plan";
import { mockGeneratePlans } from "./generate-plans";

function input(overrides: Partial<GenerateInput> = {}): GenerateInput {
  return {
    theme: "バレンタイン",
    season: "winter",
    colorPreference: { mode: "auto" },
    fixture: VALENTINE_FIXTURE,
    products: VALENTINE_PRODUCTS,
    featuredProductIds: [1],
    ...overrides,
  };
}

function ctxOf(i: GenerateInput) {
  return { productIds: new Set(i.products.map((p) => p.id)), fixture: i.fixture };
}

function product(id: number, kind: string, illustrationNo = 1): GenerateProduct {
  return { id, name: `商品${id}`, kind, color: "red", season: "all", illustrationNo };
}

function uses(plan: Plan, productId: number): number {
  return plan.placements.filter((p) => p.productId === productId).length;
}

function tierRow(plan: Plan, tier: number, slots: number): (number | null)[] {
  return Array.from({ length: slots }, (_, i) => {
    const p = plan.placements.find((x) => x.zone === "tier" && x.tier === tier && x.slot === i + 1);
    return p ? p.productId : null;
  });
}

describe("mockGeneratePlans", () => {
  it("バレンタインの例で、検査を通る、異なる 3 案を返す", () => {
    const i = input();
    const plans = mockGeneratePlans(i);

    expect(plans).toHaveLength(3);
    expect(checkPlanSet(plans)).toEqual([]);
    for (const plan of plans) {
      expect(checkPlan(plan, ctxOf(i))).toEqual([]);
      expect(plan.colors.length).toBeGreaterThanOrEqual(1);
      expect(plan.colors.length).toBeLessThanOrEqual(3);
      expect(plan.colors.every((c) => COLOR_KEYS.includes(c))).toBe(true);
      expect(Array.from(plan.reason).length).toBeLessThanOrEqual(200);
      expect(plan.placements.some((p) => p.productId === plan.mainProductId)).toBe(true);
    }
  });

  it("3 案は、置く数も名前もちがい、ゆとりの案が一番空きが多い", () => {
    const plans = mockGeneratePlans(input());
    const sizes = plans.map((p) => p.placements.length);
    expect(new Set(plans.map((p) => p.conceptName)).size).toBe(3);
    expect(sizes[2]).toBeLessThan(sizes[0]);
    expect(sizes[2]).toBeLessThan(sizes[1]);
  });

  it("どの案も、区画をうめつくさず、空きの区画を残す", () => {
    const i = input();
    const total = 3 * 4 + 2 + 2;
    for (const plan of mockGeneratePlans(i)) {
      expect(plan.placements.length).toBeLessThanOrEqual(total - 4);
      for (const row of [1, 2, 3]) {
        expect(tierRow(plan, row, 4).filter((x) => x === null).length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("同じ商品は、1 つの案で 2 回までしか置かない", () => {
    for (const plan of mockGeneratePlans(input())) {
      for (const p of VALENTINE_PRODUCTS) expect(uses(plan, p.id)).toBeLessThanOrEqual(2);
    }
  });

  it("同じ種類を 3 つ以上、となりに並べない（キャンドルを 1 段いっぱいに並べない）", () => {
    const kindOf = new Map(VALENTINE_PRODUCTS.map((p) => [p.id, p.kind]));
    for (const plan of mockGeneratePlans(input())) {
      for (const tier of [1, 2, 3]) {
        const row = tierRow(plan, tier, 4);
        for (let s = 0; s + 2 < row.length; s++) {
          const kinds = row.slice(s, s + 3).map((id) => (id === null ? null : kindOf.get(id)));
          expect(kinds[0] !== null && kinds[0] === kinds[1] && kinds[1] === kinds[2]).toBe(false);
        }
      }
    }
  });

  it("同じ商品を、となりに 3 つ以上並べない", () => {
    for (const plan of mockGeneratePlans(input())) {
      for (const tier of [1, 2, 3]) {
        const row = tierRow(plan, tier, 4);
        for (let s = 0; s + 2 < row.length; s++) {
          expect(row[s] !== null && row[s] === row[s + 1] && row[s + 1] === row[s + 2]).toBe(false);
        }
      }
    }
  });

  it("壁には、かけられる商品（カード・手さげ袋）だけを置く。お皿やマグカップは置かない", () => {
    const kindOf = new Map(VALENTINE_PRODUCTS.map((p) => [p.id, p]));
    for (const plan of mockGeneratePlans(input())) {
      for (const p of plan.placements.filter((x) => x.zone === "wall")) {
        const item = kindOf.get(p.productId)!;
        const hangs =
          (item.kind === "stationery" && item.illustrationNo !== 2) ||
          (item.kind === "gift_box" && item.illustrationNo === 2);
        expect(hangs).toBe(true);
      }
    }
  });

  it("かけられる商品がないときは、壁を空けたままにする", () => {
    const products = [
      product(1, "candle"),
      product(2, "tableware", 2),
      product(3, "tableware", 1),
      product(4, "sweets"),
      product(5, "stationery", 2),
    ];
    for (const plan of mockGeneratePlans(input({ products }))) {
      expect(plan.placements.some((p) => p.zone === "wall")).toBe(false);
    }
  });

  it("商品が少ないとき、同じ商品で列をうめず、空きを多く残す", () => {
    const products = [product(1, "candle"), product(2, "candle", 2), product(3, "sweets")];
    const i = input({ products });
    const plans = mockGeneratePlans(i);
    expect(checkPlanSet(plans)).toEqual([]);
    for (const plan of plans) {
      for (const p of products) expect(uses(plan, p.id)).toBeLessThanOrEqual(2);
      expect(plan.placements.length).toBeLessThanOrEqual(products.length * 2);
      expect(plan.placements.some((p) => p.zone !== "tier")).toBe(false);
      const empty = [1, 2, 3].flatMap((t) => tierRow(plan, t, 4)).filter((x) => x === null);
      expect(empty.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("同じ入力なら、いつも同じ結果を返す", () => {
    expect(mockGeneratePlans(input())).toEqual(mockGeneratePlans(input()));
  });

  it("配色: 指定された色を使い、おまかせのときは置いた商品の色から選ぶ", () => {
    const picked = mockGeneratePlans(
      input({ colorPreference: { mode: "pick", colors: ["navy", "gold"] } }),
    );
    for (const plan of picked) expect(plan.colors).toEqual(["navy", "gold"]);

    const auto = mockGeneratePlans(input());
    for (const plan of auto) {
      const used = new Set(
        plan.placements.map((p) => VALENTINE_PRODUCTS.find((v) => v.id === p.productId)!.color),
      );
      for (const color of plan.colors) expect(used.has(color)).toBe(true);
      expect(new Set(plan.colors).size).toBe(plan.colors.length);
    }
  });

  it("商品名やテーマが長くても、名前は 30 文字、理由は 200 文字に収める", () => {
    const long = "あ".repeat(30);
    const i = input({
      theme: long,
      products: VALENTINE_PRODUCTS.map((p) => ({ ...p, name: long })),
    });
    for (const plan of mockGeneratePlans(i)) {
      expect(checkPlan(plan, ctxOf(i))).toEqual([]);
    }
  });

  it("陳列場所の形がちがっても、検査を通る 3 案を返す", () => {
    const shapes = [
      { kind: "table", tiers: 1, slotsPerTier: 8, wallSlots: 0, floorSlots: 0 },
      { kind: "window", tiers: 2, slotsPerTier: 6, wallSlots: 4, floorSlots: 4 },
      { kind: "shelf", tiers: 5, slotsPerTier: 6, wallSlots: 0, floorSlots: 1 },
      { kind: "shelf", tiers: 1, slotsPerTier: 3, wallSlots: 0, floorSlots: 0 },
    ];
    for (const shape of shapes) {
      const i = input({ fixture: { name: "場所", ...shape } });
      const plans = mockGeneratePlans(i);
      expect(checkPlanSet(plans), JSON.stringify(shape)).toEqual([]);
      for (const plan of plans) expect(checkPlan(plan, ctxOf(i))).toEqual([]);
    }
  });

  it("商品が 1 件でも、区画が足りれば異なる 3 案を返す", () => {
    const i = input({ products: [VALENTINE_PRODUCTS[0]] });
    const plans = mockGeneratePlans(i);
    expect(checkPlanSet(plans)).toEqual([]);
    for (const plan of plans) {
      expect(plan.placements).toHaveLength(1);
      expect(plan.placements[0].productId).toBe(1);
    }
    expect(new Set(plans.map((plan) => plan.colors[0])).size).toBe(3);
    expect(new Set(plans.map((plan) => plan.decorations.join())).size).toBe(3);
  });

  it("Noël は商品が 1 件でも 3 案で配色と飾りを変え、商品は 1 つだけ置く", () => {
    const plans = mockGeneratePlans(input({ theme: "Noël", products: [VALENTINE_PRODUCTS[0]] }));
    expect(plans.map((plan) => plan.colors[0])).toEqual(["red", "dark_green", "cream"]);
    expect(new Set(plans.map((plan) => plan.decorations.join())).size).toBe(3);
    for (const plan of plans) {
      expect(plan.placements.map((p) => p.productId)).toEqual([1]);
      expect(plan.decorations.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("登録商品が 3 件なら、同じ主役をとなりの 2 区画に置ける", () => {
    const products = [product(1, "candle"), product(2, "plush"), product(3, "tableware")];
    const i = input({ theme: "クリスマス", products });
    const plans = mockGeneratePlans(i);
    expect(checkPlanSet(plans)).toEqual([]);
    for (const plan of plans) {
      const pair = plan.placements.filter((p) => p.productId === 1);
      expect(pair).toHaveLength(2);
      expect(new Set(pair.map((p) => p.tier)).size).toBe(1);
      expect(pair[1].slot - pair[0].slot).toBe(1);
      for (const tier of [1, 2, 3]) {
        expect(plan.placements.filter((p) => p.zone === "tier" && p.tier === tier)).toHaveLength(2);
      }
      expect(plan.placements.filter((p) => p.zone === "floor").map((p) => p.productId)).toEqual([
        2,
      ]);
      expect(plan.placements.some((p) => p.zone === "wall")).toBe(false);
      expect(checkPlan(plan, ctxOf(i))).toEqual([]);
    }
    expect(plans.some((plan) => uses(plan, 2) === 2 || uses(plan, 3) === 2)).toBe(true);
  });

  it("選んだ主役の 2 件が、すべての案に出る", () => {
    const plans = mockGeneratePlans(input({ featuredProductIds: [1, 5] }));
    for (const plan of plans) {
      expect([1, 5]).toContain(plan.mainProductId);
      expect(plan.placements.map((p) => p.productId)).toEqual(expect.arrayContaining([1, 5]));
    }
  });

  it("キャンドル 4 件の例では、どの案も主役を含む 2〜3 件が同じ段に並ぶ", () => {
    const i = input({
      products: [...VALENTINE_PRODUCTS, product(15, "candle", 2), product(16, "candle")],
    });
    const plans = mockGeneratePlans(i);
    for (const plan of plans) {
      const candles = plan.placements.filter((item) => [1, 2, 15, 16].includes(item.productId));
      expect(candles.length).toBeGreaterThanOrEqual(2);
      expect(candles.length).toBeLessThanOrEqual(3);
      expect(candles.map((p) => p.productId)).toContain(1);
      expect(new Set(candles.map((p) => p.tier)).size).toBe(1);
      expect(candles.at(-1)!.slot - candles[0].slot).toBe(candles.length - 1);
      expect(plan.decorations).toContain("shelf_liner");
      expect(plan.decorations.length).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(plans.map((plan) => plan.decorations.join())).size).toBe(3);
  });

  it("商品 1 件と区画 1 つのときは、3 案を作れず AiOutputError", () => {
    const i = input({
      products: [VALENTINE_PRODUCTS[0]],
      fixture: {
        name: "小さい",
        kind: "shelf",
        tiers: 1,
        slotsPerTier: 1,
        wallSlots: 0,
        floorSlots: 0,
      },
    });
    expect(() => mockGeneratePlans(i)).toThrow(AiOutputError);
  });

  it("商品が 0 件のときは AiOutputError", () => {
    expect(() => mockGeneratePlans(input({ products: [] }))).toThrow(AiOutputError);
  });
});
