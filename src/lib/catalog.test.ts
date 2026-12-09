import { describe, expect, it } from "vitest";
import {
  COLORS,
  COLOR_KEYS,
  FIXTURE_KINDS,
  FIXTURE_KIND_KEYS,
  PRODUCT_KINDS,
  PRODUCT_KIND_KEYS,
  SEASONS,
  SEASON_KEYS,
  clamp,
  colorLabel,
  productKindLabel,
} from "./catalog";

describe("catalog", () => {
  it("商品の種類は 8 つ。どれも、イラストの名前が 2 つある", () => {
    expect(PRODUCT_KIND_KEYS).toHaveLength(8);
    expect(Object.keys(PRODUCT_KINDS).sort()).toEqual([...PRODUCT_KIND_KEYS].sort());
    for (const key of PRODUCT_KIND_KEYS) {
      expect(PRODUCT_KINDS[key].illustrations).toHaveLength(2);
    }
  });

  it("色は 24 色。名前と色の値が、重ならずにそろっている", () => {
    expect(COLOR_KEYS).toHaveLength(24);
    expect(Object.keys(COLORS).sort()).toEqual([...COLOR_KEYS].sort());
    expect(new Set(COLOR_KEYS.map((k) => COLORS[k].label)).size).toBe(24);
    expect(new Set(COLOR_KEYS.map((k) => COLORS[k].hex)).size).toBe(24);
    for (const key of COLOR_KEYS) expect(COLORS[key].hex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("季節は 5 つ、陳列場所の種類は 3 つ", () => {
    expect(SEASON_KEYS).toEqual(["spring", "summer", "autumn", "winter", "all"]);
    expect(SEASONS.all.label).toBe("通年");
    expect(FIXTURE_KIND_KEYS).toEqual(["shelf", "table", "window"]);
  });

  it("段の数と区画の数の範囲は、種類ごとに要件のとおり", () => {
    expect(FIXTURE_KINDS.shelf.tiers).toEqual({ min: 1, max: 5 });
    expect(FIXTURE_KINDS.shelf.slotsPerTier).toEqual({ min: 1, max: 6 });
    expect(FIXTURE_KINDS.table.tiers).toEqual({ min: 1, max: 1 });
    expect(FIXTURE_KINDS.table.slotsPerTier).toEqual({ min: 1, max: 8 });
    expect(FIXTURE_KINDS.window.tiers).toEqual({ min: 1, max: 2 });
    expect(FIXTURE_KINDS.window.slotsPerTier).toEqual({ min: 1, max: 6 });
  });

  it("clamp は範囲に入れる。知らないキーは、そのまま表示する", () => {
    expect(clamp(5, { min: 1, max: 2 })).toBe(2);
    expect(clamp(0, { min: 1, max: 2 })).toBe(1);
    expect(productKindLabel("candle")).toBe("キャンドル");
    expect(colorLabel("unknown")).toBe("unknown");
  });
});
