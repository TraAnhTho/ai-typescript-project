import { describe, expect, it } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../../../tests/fixtures/valentine";
import { buildGeneratePlansInput, GENERATE_PLANS_INSTRUCTIONS } from "./generate-plans";

describe("GENERATE_PLANS_INSTRUCTIONS", () => {
  it("まとまり、主役、空きの使い方、3 案の違い、1 区画 1 商品の指示がある", () => {
    for (const phrase of [
      "となりの区画にまとめて",
      "主役の商品を 1 つ",
      "余白",
      "少なくとも 1 つの区画で",
      "1 つの区画に置ける商品は 1 つだけ",
      "同じ主役をとなりの 2 区画に置いて",
      "空の区画は、placements に入れません",
      "200 文字",
      "30 文字",
    ]) {
      expect(GENERATE_PLANS_INSTRUCTIONS, phrase).toContain(phrase);
    }
  });
});

describe("buildGeneratePlansInput", () => {
  const text = buildGeneratePlansInput({
    theme: "バレンタイン",
    season: "winter",
    colorPreference: { mode: "auto" },
    fixture: VALENTINE_FIXTURE,
    products: VALENTINE_PRODUCTS,
    featuredProductIds: [1, 5],
  });

  it("テーマ、季節、配色、陳列場所の形、全商品を文字で渡す", () => {
    expect(text).toContain("テーマ: バレンタイン");
    expect(text).toContain("季節: winter（冬）");
    expect(text).toContain("おまかせ");
    expect(text).toContain("段の数: 3");
    expect(text).toContain("1 段の区画の数: 4");
    expect(text).toContain("壁の区画の数: 2");
    expect(text).toContain("床の区画の数: 2");
    expect(text).toContain("featuredProductIds: 1, 5");
    expect(text).toContain("shelf_liner");
    expect(text).not.toContain("table_runner");
    expect(text).toContain("id=1 / 名前: ローズの香りキャンドル / kind=candle");
    expect(text).toContain("id=14 / 名前: 薄紫のハンカチ / kind=towel");
    expect(text.match(/- id=/g)).toHaveLength(14);
  });

  it("壁と床の区画がないときは、使わないと書く。色を選んだときは、その色を書く", () => {
    const other = buildGeneratePlansInput({
      theme: "春",
      season: "spring",
      colorPreference: { mode: "pick", colors: ["pink", "gold"] },
      fixture: { ...VALENTINE_FIXTURE, wallSlots: 0, floorSlots: 0 },
      products: VALENTINE_PRODUCTS.slice(0, 1),
      featuredProductIds: [1],
    });
    expect(other).toContain("壁の区画: なし");
    expect(other).toContain("床の区画: なし");
    expect(other).toContain("pink（ピンク）、gold（金）");
  });

  it("クリスマスの背景を、商品の番号とは別に 3 案分伝える", () => {
    const christmas = buildGeneratePlansInput({
      theme: "クリスマス",
      season: "winter",
      colorPreference: { mode: "auto" },
      fixture: VALENTINE_FIXTURE,
      products: VALENTINE_PRODUCTS.slice(0, 1),
      featuredProductIds: [1],
    });
    expect(christmas).toContain("赤いチェックのラグ");
    expect(christmas).toContain("枝のガーランド");
    expect(christmas).toContain("白金のリース");
    expect(christmas.match(/- id=/g)).toHaveLength(1);
  });
});
