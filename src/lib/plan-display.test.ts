import { describe, expect, it } from "vitest";
import {
  parseColors,
  parseDecorations,
  parsePlacements,
  productsInPlacements,
  resolveMainProduct,
} from "./plan-display";

const products = [{ id: 1 }, { id: 2 }, { id: 3 }];
const placements = [
  { productId: 1, zone: "tier" as const, tier: 1, slot: 1 },
  { productId: 2, zone: "floor" as const, slot: 1 },
];

describe("resolveMainProduct（主役の商品の表示の決まり）", () => {
  it("商品があり、置き場所にも置かれているときだけ返す", () => {
    expect(resolveMainProduct(1, placements, products)).toEqual({ id: 1 });
    expect(resolveMainProduct(2, placements, products)).toEqual({ id: 2 });
  });

  it("置き場所から外されたときは null（商品は今もある）", () => {
    expect(resolveMainProduct(3, placements, products)).toBeNull();
  });

  it("商品が消されたときは null（置き場所に番号だけ残っていても）", () => {
    expect(resolveMainProduct(1, placements, [{ id: 2 }])).toBeNull();
  });

  it("外した商品をまた置くと、また返す", () => {
    const again = [...placements, { productId: 3, zone: "wall" as const, slot: 1 }];
    expect(resolveMainProduct(3, again, products)).toEqual({ id: 3 });
  });
});

describe("productsInPlacements", () => {
  it("置き場所に出てくる商品だけ。消された商品は入らない", () => {
    expect(productsInPlacements(placements, [{ id: 1 }, { id: 3 }])).toEqual([{ id: 1 }]);
    expect(productsInPlacements(placements, products)).toEqual([{ id: 1 }, { id: 2 }]);
  });
});

describe("列（json）の読み取り", () => {
  it("形が合うときは、そのまま返す", () => {
    expect(parsePlacements(placements)).toEqual(placements);
    expect(parseColors(["red", "gold"])).toEqual(["red", "gold"]);
    expect(parseDecorations(["flowers"])).toEqual(["flowers"]);
  });

  it("形が合わないときは、空として扱う（画面は止まらない）", () => {
    expect(parsePlacements({ a: 1 })).toEqual([]);
    expect(parsePlacements([{ productId: "x" }])).toEqual([]);
    expect(parseColors(["not_a_color"])).toEqual([]);
    expect(parseDecorations(null)).toEqual([]);
  });
});
