import { describe, expect, it } from "vitest";
import {
  checkPlan,
  checkPlanSet,
  checkWallProducts,
  plansDiffer,
  type GenerateProduct,
  type Plan,
  type PlanContext,
} from "./plan";

const ctx: PlanContext = {
  productIds: new Set([1, 2, 3]),
  fixture: { kind: "shelf", tiers: 2, slotsPerTier: 3, wallSlots: 1, floorSlots: 1 },
};

function plan(overrides: Partial<Plan> = {}): Plan {
  return {
    conceptName: "やさしい案",
    colors: ["pink", "white"],
    mainProductId: 1,
    placements: [
      { productId: 1, zone: "tier", tier: 1, slot: 2 },
      { productId: 2, zone: "wall", slot: 1 },
      { productId: 3, zone: "floor", slot: 1 },
    ],
    reason: "目立たせます。",
    decorations: [],
    ...overrides,
  };
}

describe("checkPlan（出力の検査 3〜10）", () => {
  it("正しい案は、問題がない", () => {
    expect(checkPlan(plan(), ctx)).toEqual([]);
  });

  it("3: 登録にない商品番号", () => {
    const p = plan({
      placements: [
        { productId: 1, zone: "tier", tier: 1, slot: 1 },
        { productId: 99, zone: "tier", tier: 1, slot: 2 },
      ],
    });
    expect(checkPlan(p, ctx).join()).toContain("登録にない商品番号");
  });

  it("4: 主役の商品が置かれていない", () => {
    expect(
      checkPlan(
        plan({ mainProductId: 2, placements: [{ productId: 1, zone: "wall", slot: 1 }] }),
        ctx,
      ).join(),
    ).toContain("主役");
  });

  it("5: zone が正しくない。tier は zone が tier のときだけ", () => {
    const bad = plan({
      placements: [{ productId: 1, zone: "ceiling" as never, slot: 1 }],
    });
    expect(checkPlan(bad, ctx).join()).toContain("zone");

    const noTier = plan({ placements: [{ productId: 1, zone: "tier", slot: 1 }] });
    expect(checkPlan(noTier, ctx).join()).toContain("tier が必要");

    const wallTier = plan({ placements: [{ productId: 1, zone: "wall", tier: 1, slot: 1 }] });
    expect(checkPlan(wallTier, ctx).join()).toContain("tier を付けません");
  });

  it("6: 段と区画の番号が、陳列場所の範囲の中にある", () => {
    const cases = [
      { productId: 1, zone: "tier" as const, tier: 3, slot: 1 },
      { productId: 1, zone: "tier" as const, tier: 0, slot: 1 },
      { productId: 1, zone: "tier" as const, tier: 1, slot: 4 },
      { productId: 1, zone: "tier" as const, tier: 1, slot: 0 },
      { productId: 1, zone: "wall" as const, slot: 2 },
      { productId: 1, zone: "floor" as const, slot: 2 },
    ];
    for (const placement of cases) {
      expect(
        checkPlan(plan({ placements: [placement] }), ctx).join(),
        JSON.stringify(placement),
      ).toContain("範囲の外");
    }
  });

  it("6: 壁や床の区画がない陳列場所に、壁や床は置けない", () => {
    const none = { ...ctx, fixture: { ...ctx.fixture, wallSlots: 0, floorSlots: 0 } };
    expect(checkPlan(plan(), none).join()).toContain("範囲の外");
  });

  it("7: 同じ区画に 2 回置けない。壁・床の同じ番号は別の区画", () => {
    const dup = plan({
      placements: [
        { productId: 1, zone: "tier", tier: 1, slot: 1 },
        { productId: 2, zone: "tier", tier: 1, slot: 1 },
      ],
    });
    expect(checkPlan(dup, ctx).join()).toContain("2 回");

    const ok = plan({
      placements: [
        { productId: 1, zone: "tier", tier: 1, slot: 1 },
        { productId: 1, zone: "wall", slot: 1 },
        { productId: 1, zone: "floor", slot: 1 },
        { productId: 1, zone: "tier", tier: 2, slot: 1 },
      ],
    });
    expect(checkPlan(ok, ctx)).toEqual([]);
  });

  it("8: 色は色表の 1〜3 色で、重ならない", () => {
    for (const colors of [[], ["pink", "white", "red", "gold"], ["pink", "pink"], ["hotpink"]]) {
      expect(checkPlan(plan({ colors: colors as never }), ctx).join(), colors.join()).toContain(
        "colors",
      );
    }
    expect(checkPlan(plan({ colors: ["gold"] }), ctx)).toEqual([]);
  });

  it("9: reason は 200 文字まで（文字数で数える）", () => {
    expect(checkPlan(plan({ reason: "あ".repeat(200) }), ctx)).toEqual([]);
    expect(checkPlan(plan({ reason: "あ".repeat(201) }), ctx).join()).toContain("reason");
    expect(checkPlan(plan({ reason: "😀".repeat(200) }), ctx)).toEqual([]);
  });

  it("10: conceptName は 1〜30 文字、置き場所は 1 つ以上", () => {
    expect(checkPlan(plan({ conceptName: "" }), ctx).join()).toContain("conceptName");
    expect(checkPlan(plan({ conceptName: "あ".repeat(31) }), ctx).join()).toContain("conceptName");
    expect(checkPlan(plan({ conceptName: "あ".repeat(30) }), ctx)).toEqual([]);
    expect(checkPlan(plan({ placements: [] }), ctx).join()).toContain("1 つ以上");
  });
});

describe("checkWallProducts（出力の検査 14。生成だけ）", () => {
  const item = (id: number, kind: string, illustrationNo: number): GenerateProduct => ({
    id,
    name: `商品${id}`,
    kind,
    color: "red",
    season: "all",
    illustrationNo,
  });
  const products = [
    item(1, "tableware", 2), // 小さなお皿
    item(2, "tableware", 1), // マグカップ
    item(3, "stationery", 1), // カード
    item(4, "stationery", 2), // ノート
    item(5, "gift_box", 2), // 手さげ袋
    item(6, "gift_box", 1), // リボンつきの箱
    item(7, "candle", 1),
  ];
  const onWall = (productId: number, slot = 1) => ({ productId, zone: "wall" as const, slot });
  const check = (placements: Plan["placements"]) =>
    checkWallProducts(plan({ placements }), products);

  it("お皿とマグカップを壁に置くと、問題になる（形の名前が説明に入る）", () => {
    expect(check([onWall(1)]).join()).toContain("小さなお皿");
    expect(check([onWall(2)]).join()).toContain("マグカップ");
  });

  it("ノート、リボンつきの箱、キャンドルも、壁にかけられない", () => {
    for (const id of [4, 6, 7]) expect(check([onWall(id)]), `id=${id}`).toHaveLength(1);
  });

  it("カードと手さげ袋は、壁に置ける", () => {
    expect(check([onWall(3), onWall(5, 2)])).toEqual([]);
  });

  it("壁の区画が空でも、問題ない", () => {
    expect(
      check([
        { productId: 1, zone: "tier", tier: 1, slot: 1 },
        { productId: 2, zone: "floor", slot: 1 },
      ]),
    ).toEqual([]);
  });

  it("段と床では、商品の種類を見ない。壁の問題は 1 つずつ数える", () => {
    expect(
      check([
        { productId: 1, zone: "tier", tier: 1, slot: 1 },
        onWall(1),
        onWall(2, 2),
        onWall(3, 3),
      ]),
    ).toHaveLength(2);
  });

  it("登録にない商品番号は、ここでは数えない（checkPlan が見る）", () => {
    expect(check([onWall(99)])).toEqual([]);
  });

  it("checkPlan は、壁の商品の種類を見ない（保存と直しは、これまでどおり）", () => {
    expect(
      checkPlan(plan({ mainProductId: 1, placements: [onWall(1)] }), {
        ...ctx,
        productIds: new Set([1]),
      }),
    ).toEqual([]);
  });
});

describe("checkPlanSet（出力の検査 1・2）", () => {
  const a = plan();
  const b = plan({ placements: [{ productId: 1, zone: "tier", tier: 1, slot: 1 }] });
  const c = plan({ placements: [{ productId: 2, zone: "tier", tier: 1, slot: 1 }] });

  it("ちょうど 3 つで、どれも違えば合格", () => {
    expect(checkPlanSet([a, b, c])).toEqual([]);
  });

  it("3 つでないと失敗", () => {
    expect(checkPlanSet([a, b])).not.toEqual([]);
    expect(checkPlanSet([a, b, c, a])).not.toEqual([]);
    expect(checkPlanSet([])).not.toEqual([]);
  });

  it("同じ配置が 2 つあると失敗。配色や主役が同じだけなら失敗にしない", () => {
    expect(checkPlanSet([a, b, { ...b, conceptName: "別の名前" }]).join()).toContain("同じ配置");
    expect(checkPlanSet([a, { ...b, colors: ["red"], mainProductId: 1 }, c])).toEqual([]);
  });

  it("商品だけが違う、または空きだけが違えば、違う配置", () => {
    const base = plan({ placements: [{ productId: 1, zone: "tier", tier: 1, slot: 1 }] });
    expect(
      plansDiffer(base, plan({ placements: [{ productId: 2, zone: "tier", tier: 1, slot: 1 }] })),
    ).toBe(true);
    expect(
      plansDiffer(
        base,
        plan({
          placements: [
            { productId: 1, zone: "tier", tier: 1, slot: 1 },
            { productId: 1, zone: "tier", tier: 1, slot: 2 },
          ],
        }),
      ),
    ).toBe(true);
    expect(
      plansDiffer(base, plan({ placements: [{ productId: 1, zone: "tier", tier: 1, slot: 1 }] })),
    ).toBe(false);
  });
});
