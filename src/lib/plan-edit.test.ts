import { describe, expect, it } from "vitest";
import { checkPlacements } from "@/lib/plan";
import { cellsOf, moveOrSwap, toPlacements, toSelection, withCell } from "@/lib/plan-edit";
import { updatePlanInputSchema } from "@/lib/validation";

const fixture = { tiers: 2, slotsPerTier: 3, wallSlots: 1, floorSlots: 2 };

describe("cellsOf", () => {
  it("壁、段（上から）、床の順に、すべての区画を返す", () => {
    const cells = cellsOf(fixture);
    expect(cells).toHaveLength(1 + 6 + 2);
    expect(cells[0]).toMatchObject({ zone: "wall", slot: 1, label: "壁の 1 番目" });
    expect(cells[1]).toMatchObject({ zone: "tier", tier: 1, slot: 1, label: "1 段目の 1 番目" });
    expect(cells[6]).toMatchObject({ zone: "tier", tier: 2, slot: 3 });
    expect(cells[8]).toMatchObject({ zone: "floor", slot: 2, label: "床の 2 番目" });
    expect(new Set(cells.map((c) => c.key)).size).toBe(cells.length);
  });

  it("壁と床の区画が 0 のときは、段だけ", () => {
    expect(cellsOf({ ...fixture, wallSlots: 0, floorSlots: 0 })).toHaveLength(6);
  });
});

describe("選択と置き場所", () => {
  const cells = cellsOf(fixture);
  const placements = [
    { productId: 1, zone: "tier" as const, tier: 2, slot: 1 },
    { productId: 2, zone: "wall" as const, slot: 1 },
    { productId: 9, zone: "floor" as const, slot: 2 },
  ];

  it("消された商品（products にない）の区画は、空として除く", () => {
    const selection = toSelection(placements, [{ id: 1 }, { id: 2 }]);
    expect(Object.values(selection).sort()).toEqual([1, 2]);
  });

  it("置き場所に戻すと、壁と床には tier がなく、空は入らない", () => {
    const selection = toSelection(placements, [{ id: 1 }, { id: 2 }, { id: 9 }]);
    expect(toPlacements(cells, selection)).toEqual([
      { productId: 2, zone: "wall", slot: 1 },
      { productId: 1, zone: "tier", tier: 2, slot: 1 },
      { productId: 9, zone: "floor", slot: 2 },
    ]);
  });

  it("withCell は元を変えず、null で空にする。同じ商品を複数の区画に置ける", () => {
    const base = { a: 1 };
    const next = withCell(withCell(base, "b", 1), "c", 1);
    expect(next).toEqual({ a: 1, b: 1, c: 1 });
    expect(base).toEqual({ a: 1 });
    expect(withCell(next, "a", null)).toEqual({ b: 1, c: 1 });
  });
});

describe("置き場所の直しの検査", () => {
  const ctx = { productIds: new Set([1, 2]), fixture: { ...fixture, kind: "shelf" } };

  it("0 件でも、同じ商品の複数配置でも、合格", () => {
    expect(checkPlacements([], ctx)).toEqual([]);
    expect(
      checkPlacements(
        [
          { productId: 1, zone: "tier", tier: 1, slot: 1 },
          { productId: 1, zone: "tier", tier: 1, slot: 2 },
        ],
        ctx,
      ),
    ).toEqual([]);
  });

  it("ほかの商品番号、範囲の外、重複は不合格", () => {
    expect(checkPlacements([{ productId: 3, zone: "wall", slot: 1 }], ctx)).not.toEqual([]);
    expect(checkPlacements([{ productId: 1, zone: "tier", tier: 1, slot: 4 }], ctx)).not.toEqual(
      [],
    );
    expect(checkPlacements([{ productId: 1, zone: "floor", slot: 3 }], ctx)).not.toEqual([]);
    expect(
      checkPlacements(
        [
          { productId: 1, zone: "wall", slot: 1 },
          { productId: 2, zone: "wall", slot: 1 },
        ],
        ctx,
      ),
    ).not.toEqual([]);
  });

  it("入力の形: タイトルとメモと置き場所。置き場所が空でもよい", () => {
    const ok = updatePlanInputSchema.safeParse({ title: " a ", note: "", placements: [] });
    expect(ok.success && ok.data).toEqual({ title: "a", note: null, placements: [] });
    expect(updatePlanInputSchema.safeParse({ title: "", placements: [] }).success).toBe(false);
    expect(updatePlanInputSchema.safeParse({ title: "a" }).success).toBe(false);
  });
});

describe("moveOrSwap", () => {
  const selection = { "tier:1:1": 10, "tier:1:2": 20 };

  it("空の区画へ動かすと、もとの区画は空になる。元の選択は変えない", () => {
    expect(moveOrSwap(selection, "tier:1:1", "tier:1:3")).toEqual({
      "tier:1:2": 20,
      "tier:1:3": 10,
    });
    expect(selection).toEqual({ "tier:1:1": 10, "tier:1:2": 20 });
  });

  it("商品のある区画へ動かすと、入れ替わる", () => {
    expect(moveOrSwap(selection, "tier:1:1", "tier:1:2")).toEqual({
      "tier:1:1": 20,
      "tier:1:2": 10,
    });
  });

  it("空の区画から動かす、同じ区画へ動かすときは、何も変わらない", () => {
    expect(moveOrSwap(selection, "tier:1:5", "tier:1:1")).toEqual(selection);
    expect(moveOrSwap(selection, "tier:1:1", "tier:1:1")).toEqual(selection);
  });
});
