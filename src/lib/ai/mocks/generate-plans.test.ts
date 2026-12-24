import { describe, expect, it } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../../../tests/fixtures/valentine";
import {
  COLOR_KEYS,
  decorationsAllowedFor,
  MAX_DECORATIONS,
  MIN_GENERATED_DECORATIONS,
} from "@/lib/catalog";
import { AiOutputError } from "@/lib/ai/errors";
import {
  checkDecorationCount,
  checkFeatured,
  checkMainShare,
  checkPlan,
  checkPlanSet,
  checkWallProducts,
  mainShareRange,
  type GenerateInput,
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
    featuredProductIds: [1, 5],
    ...overrides,
  };
}

function ctxOf(i: GenerateInput) {
  return { productIds: new Set(i.products.map((p) => p.id)), fixture: i.fixture };
}

function uses(plan: Plan, productId: number): number {
  return plan.placements.filter((p) => p.productId === productId).length;
}

// 3 案が、すべての出力の検査（生成の検査 1〜17）を通ること
function expectValid(i: GenerateInput, plans: Plan[], label = "") {
  expect(plans, label).toHaveLength(3);
  expect(checkPlanSet(plans), label).toEqual([]);
  for (const plan of plans) {
    expect(checkPlan(plan, ctxOf(i)), label).toEqual([]);
    expect(checkFeatured(plan, i.featuredProductIds), label).toEqual([]);
    expect(checkMainShare(plan, i.featuredProductIds, i.fixture), label).toEqual([]);
    expect(checkDecorationCount(plan), label).toEqual([]);
    expect(checkWallProducts(plan, i.products), label).toEqual([]);
  }
}

describe("mockGeneratePlans", () => {
  it("バレンタインの例で、すべての検査を通る、異なる 3 案を返す", () => {
    const i = input();
    const plans = mockGeneratePlans(i);
    expectValid(i, plans);
    for (const plan of plans) {
      expect(plan.colors.length).toBeGreaterThanOrEqual(1);
      expect(plan.colors.length).toBeLessThanOrEqual(3);
      expect(plan.colors.every((c) => COLOR_KEYS.includes(c))).toBe(true);
      expect(Array.from(plan.reason).length).toBeLessThanOrEqual(200);
      expect(i.featuredProductIds).toContain(plan.mainProductId);
    }
    expect(new Set(plans.map((p) => p.conceptName)).size).toBe(3);
  });

  it("置くのは、選んだ主役だけ。登録されているほかの商品は置かない", () => {
    for (const featuredProductIds of [[1], [1, 5], [1, 5, 9], [12]]) {
      for (const plan of mockGeneratePlans(input({ featuredProductIds }))) {
        for (const p of plan.placements) expect(featuredProductIds).toContain(p.productId);
      }
    }
  });

  it("主役は、どれも 1 つ以上置き、全部の合計が、区画の 30〜50% に入る", () => {
    for (const featuredProductIds of [[1], [1, 5], [1, 5, 9]]) {
      const i = input({ featuredProductIds });
      const { min, max } = mainShareRange(i.fixture, featuredProductIds.length);
      for (const plan of mockGeneratePlans(i)) {
        expect(plan.placements.length).toBeGreaterThanOrEqual(min);
        expect(plan.placements.length).toBeLessThanOrEqual(max);
        const counts = featuredProductIds.map((id) => uses(plan, id));
        for (const n of counts) expect(n).toBeGreaterThanOrEqual(1);
        expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("バレンタインの棚（14 区画）では、主役 2 件で 5〜7 個を置く。1 件では 1 つだけにならない", () => {
    for (const plan of mockGeneratePlans(input())) {
      expect(plan.placements.length).toBeGreaterThanOrEqual(5);
      expect(plan.placements.length).toBeLessThanOrEqual(7);
    }
    for (const plan of mockGeneratePlans(input({ featuredProductIds: [1] }))) {
      expect(uses(plan, 1)).toBeGreaterThanOrEqual(5);
    }
  });

  it("同じ商品は、続いた区画にまとまる（段ごとに、同じ商品がとびとびにならない）", () => {
    for (const plan of mockGeneratePlans(input())) {
      for (const tier of [1, 2, 3]) {
        const row = plan.placements
          .filter((p) => p.zone === "tier" && p.tier === tier)
          .sort((a, b) => a.slot - b.slot);
        for (const id of new Set(row.map((p) => p.productId))) {
          const slots = row.filter((p) => p.productId === id).map((p) => p.slot);
          expect(Math.max(...slots) - Math.min(...slots), `段 ${tier} 商品 ${id}`).toBe(
            slots.length - 1,
          );
        }
      }
    }
  });

  it("どの案も、区画をうめつくさず、空きの区画を残す", () => {
    for (const plan of mockGeneratePlans(input())) {
      expect(plan.placements.length).toBeLessThanOrEqual(7);
    }
  });

  it("飾りは、案ごとに 3〜6 個で、組み合わせがちがい、この場所で使えるものだけ", () => {
    const fixtures = [
      VALENTINE_FIXTURE,
      { name: "机", kind: "table", tiers: 1, slotsPerTier: 6, wallSlots: 0, floorSlots: 0 },
      { name: "窓", kind: "window", tiers: 2, slotsPerTier: 4, wallSlots: 2, floorSlots: 0 },
    ];
    for (const fixture of fixtures) {
      const plans = mockGeneratePlans(input({ fixture }));
      expect(new Set(plans.map((p) => p.decorations.join())).size, fixture.kind).toBe(3);
      for (const plan of plans) {
        expect(plan.decorations.length).toBeGreaterThanOrEqual(MIN_GENERATED_DECORATIONS);
        expect(plan.decorations.length).toBeLessThanOrEqual(MAX_DECORATIONS);
        const allowed = decorationsAllowedFor(fixture.kind);
        for (const key of plan.decorations) expect(allowed).toContain(key);
      }
    }
  });

  it("陳列場所と主役がちがっても、すべての検査を通る（壁にかけられない商品を壁に置かない）", () => {
    const fixtures = [
      VALENTINE_FIXTURE,
      { name: "窓", kind: "window", tiers: 2, slotsPerTier: 4, wallSlots: 4, floorSlots: 2 },
      { name: "机", kind: "table", tiers: 1, slotsPerTier: 6, wallSlots: 2, floorSlots: 2 },
    ];
    for (const fixture of fixtures) {
      for (const featuredProductIds of [[1], [5], [8], [10], [1, 5], [7, 11], [1, 5, 12]]) {
        const i = input({ fixture, featuredProductIds });
        expectValid(i, mockGeneratePlans(i), `${fixture.kind} ${featuredProductIds}`);
      }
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
      const i = input({ fixture: { name: "場所", ...shape }, featuredProductIds: [1] });
      expectValid(i, mockGeneratePlans(i), JSON.stringify(shape));
    }
  });

  it("商品が 1 件でも、区画が足りれば異なる 3 案を返す（主役の数は区画の 30〜50%）", () => {
    const i = input({ products: [VALENTINE_PRODUCTS[0]], featuredProductIds: [1] });
    const plans = mockGeneratePlans(i);
    expectValid(i, plans);
    for (const plan of plans) {
      expect(plan.placements.every((p) => p.productId === 1)).toBe(true);
      expect(plan.placements.length).toBeGreaterThan(1);
    }
    expect(new Set(plans.map((plan) => plan.colors[0])).size).toBe(3);
  });

  it("Noël は 3 案で配色と飾りを変える", () => {
    const i = input({
      theme: "Noël",
      products: [VALENTINE_PRODUCTS[0]],
      featuredProductIds: [1],
    });
    const plans = mockGeneratePlans(i);
    expectValid(i, plans);
    expect(plans.map((plan) => plan.colors[0])).toEqual(["red", "dark_green", "cream"]);
    expect(new Set(plans.map((plan) => plan.decorations.join())).size).toBe(3);
  });

  it("同じ入力なら、いつも同じ結果を返す", () => {
    expect(mockGeneratePlans(input())).toEqual(mockGeneratePlans(input()));
  });

  it("3 案とも、選んだ主役が全部出る。mainProductId は主役の中から選ぶ", () => {
    const plans = mockGeneratePlans(input({ featuredProductIds: [1, 5, 9] }));
    for (const plan of plans) {
      expect([1, 5, 9]).toContain(plan.mainProductId);
      for (const id of [1, 5, 9]) expect(uses(plan, id)).toBeGreaterThanOrEqual(1);
    }
    expect(new Set(plans.map((p) => p.mainProductId)).size).toBeGreaterThan(1);
  });

  it("配色: 指定された色を使い、おまかせのときは置いた商品の色から選ぶ", () => {
    const picked = mockGeneratePlans(
      input({ colorPreference: { mode: "pick", colors: ["navy", "gold"] } }),
    );
    for (const plan of picked) expect(plan.colors).toEqual(["navy", "gold"]);

    for (const plan of mockGeneratePlans(input())) {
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

  it("陳列の希望: 色と飾りを取り入れる。主役ではない商品は、頼まれても置かない", () => {
    const i = input({
      displayRequest: "ピンクのリボンとランプを使って、キャンドルとチョコを中央に",
    });
    const plans = mockGeneratePlans(i);
    expectValid(i, plans);
    for (const plan of plans) {
      expect(plan.colors[0]).toBe("pink");
      expect(plan.decorations).toEqual(expect.arrayContaining(["ribbon", "lamp"]));
      for (const p of plan.placements) expect(i.featuredProductIds).toContain(p.productId);
    }
  });

  it("陳列の希望: この場所で使えない飾り（テーブルランナー）は、棚では入らない", () => {
    const plans = mockGeneratePlans(input({ displayRequest: "テーブルランナーを敷いて" }));
    for (const plan of plans) expect(plan.decorations).not.toContain("table_runner");
  });

  it("主役がない、区画が足りない、商品がないときは AiOutputError", () => {
    expect(() => mockGeneratePlans(input({ products: [] }))).toThrow(AiOutputError);
    expect(() => mockGeneratePlans(input({ featuredProductIds: [999] }))).toThrow(AiOutputError);
    expect(() =>
      mockGeneratePlans(
        input({
          fixture: {
            name: "小",
            kind: "shelf",
            tiers: 1,
            slotsPerTier: 1,
            wallSlots: 0,
            floorSlots: 0,
          },
          featuredProductIds: [1, 5, 9],
        }),
      ),
    ).toThrow(AiOutputError);
  });
});
