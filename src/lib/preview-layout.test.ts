import { describe, expect, it } from "vitest";
import { buildLayout, spotFor, VIEW_W } from "./preview-layout";

const candle = { kind: "candle", illustrationNo: 1 };

describe("buildLayout / spotFor", () => {
  it("段は上から下へ並び、1 段の中の区画は左から右へ並ぶ", () => {
    const layout = buildLayout({
      kind: "shelf",
      tiers: 3,
      slotsPerTier: 4,
      wallSlots: 2,
      floorSlots: 2,
    });
    expect(layout.tiers).toHaveLength(3);
    expect(layout.tiers[0].baseY).toBeLessThan(layout.tiers[1].baseY);
    expect(layout.tiers[1].baseY).toBeLessThan(layout.tiers[2].baseY);
    const xs = layout.tiers[0].centers;
    expect(xs).toHaveLength(4);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  });

  it("壁は一番上、床は一番下にある（棚）", () => {
    const layout = buildLayout({
      kind: "shelf",
      tiers: 2,
      slotsPerTier: 3,
      wallSlots: 2,
      floorSlots: 2,
    });
    expect(layout.wall!.baseY).toBeLessThan(layout.tiers[0].top);
    expect(layout.floor.baseY).toBeGreaterThan(layout.tiers[1].bottom);
    expect(layout.height).toBeGreaterThan(layout.floor.baseY);
  });

  it("テーブルの床は、天板の下（脚のあいだ）。窓際は段が 2 つまで", () => {
    const table = buildLayout({
      kind: "table",
      tiers: 1,
      slotsPerTier: 8,
      wallSlots: 0,
      floorSlots: 2,
    });
    expect(table.legs).not.toBeNull();
    expect(table.floor.baseY).toBeGreaterThan(table.tiers[0].bottom);
    expect(table.floor.baseY).toBeLessThanOrEqual(table.legs!.bottom);
    expect(table.floor.centers[0]).toBeGreaterThan(table.legs!.xs[0]);
    expect(table.floor.centers[1]).toBeLessThan(table.legs!.xs[1]);

    const win = buildLayout({
      kind: "window",
      tiers: 2,
      slotsPerTier: 6,
      wallSlots: 0,
      floorSlots: 0,
    });
    expect(win.tiers).toHaveLength(2);
    expect(win.wall).toBeNull();
  });

  it("商品の底が、棚板（段）・床の線にそろい、区画の幅を超えない", () => {
    const layout = buildLayout({
      kind: "table",
      tiers: 1,
      slotsPerTier: 8,
      wallSlots: 0,
      floorSlots: 0,
    });
    const slotW = layout.tiers[0].slotW;
    for (let slot = 1; slot <= 8; slot++) {
      const spot = spotFor(layout, { zone: "tier", tier: 1, slot }, candle)!;
      expect(spot.size).toBeLessThanOrEqual(slotW);
      expect(spot.baseY).toBe(layout.tiers[0].baseY);
      // 絵の底（64 のうち 60）が baseY にそろう
      expect(spot.y + (spot.size * 60) / 64).toBeCloseTo(spot.baseY, 5);
      expect(spot.x).toBeGreaterThanOrEqual(0);
      expect(spot.x + spot.size).toBeLessThanOrEqual(VIEW_W);
    }
    const a = spotFor(layout, { zone: "tier", tier: 1, slot: 1 }, candle)!;
    const b = spotFor(layout, { zone: "tier", tier: 1, slot: 2 }, candle)!;
    expect(a.x + a.size).toBeLessThanOrEqual(b.x);
  });

  it("範囲の外の区画や、ない場所は null（描かない）", () => {
    const layout = buildLayout({
      kind: "shelf",
      tiers: 2,
      slotsPerTier: 3,
      wallSlots: 0,
      floorSlots: 1,
    });
    expect(spotFor(layout, { zone: "tier", tier: 3, slot: 1 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "tier", tier: 1, slot: 4 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "tier", tier: 1, slot: 0 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "tier", slot: 1 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "wall", slot: 1 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "floor", slot: 2 }, candle)).toBeNull();
    expect(spotFor(layout, { zone: "floor", slot: 1 }, candle)).not.toBeNull();
    expect(spotFor(layout, { zone: "sky", slot: 1 }, candle)).toBeNull();
  });
});
