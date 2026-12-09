import { describe, expect, it } from "vitest";
import { chooseIllustrationNo } from "./illustration";

describe("chooseIllustrationNo", () => {
  it("1 か 2 を返し、同じ入力ならいつも同じ", () => {
    const first = chooseIllustrationNo("candle", "ローズの香りキャンドル");
    expect([1, 2]).toContain(first);
    for (let i = 0; i < 5; i++) {
      expect(chooseIllustrationNo("candle", "ローズの香りキャンドル")).toBe(first);
    }
  });

  it("名前がちがうと、1 と 2 の両方が出る", () => {
    const numbers = new Set(
      Array.from({ length: 30 }, (_, i) => chooseIllustrationNo("plush", `ぬいぐるみ ${i}`)),
    );
    expect(numbers).toEqual(new Set([1, 2]));
  });
});
