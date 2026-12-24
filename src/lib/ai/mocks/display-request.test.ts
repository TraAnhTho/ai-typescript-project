import { describe, expect, it } from "vitest";
import { hasHints, parseDisplayRequest } from "./display-request";

describe("parseDisplayRequest", () => {
  it("空・未指定・空白だけのときは、何も取り出さない", () => {
    for (const text of [undefined, "", "   ", "\n"]) {
      const hints = parseDisplayRequest(text);
      expect(hints).toEqual({ kinds: [], colors: [], decorations: [] });
      expect(hasHints(hints)).toBe(false);
    }
  });

  it("例の文から、種類（書いた順）と色を、決まったキーで取り出す", () => {
    const hints = parseDisplayRequest(
      "キャンドルとチョコを中央に置き、ピンクの飾りを使ってください",
    );
    expect(hints.kinds).toEqual(["candle", "sweets"]);
    expect(hints.colors).toEqual(["pink"]);
    expect(hints.decorations).toEqual([]);
    expect(hasHints(hints)).toBe(true);
  });

  it("「薄ピンク」の中の「ピンク」を、別の色にしない", () => {
    expect(parseDisplayRequest("薄ピンクにして").colors).toEqual(["light_pink"]);
    expect(parseDisplayRequest("薄ピンクとピンク").colors).toEqual(["light_pink", "pink"]);
  });

  it("飾りを既存のキーに直す。「花びら」は花にしない", () => {
    expect(parseDisplayRequest("花としき紙とライト").decorations).toEqual([
      "flowers",
      "shelf_liner",
      "string_lights",
    ]);
    expect(parseDisplayRequest("テーブルランナー").decorations).toEqual(["table_runner"]);
    expect(parseDisplayRequest("花びらをまく").decorations).toEqual([]);
    expect(parseDisplayRequest("花びらとサテンのリボン").decorations).toEqual(["ribbon"]);
    expect(parseDisplayRequest("ランプと観葉植物と写真立てとかご").decorations).toEqual([
      "lamp",
      "plant",
      "frame",
      "basket",
    ]);
  });

  it("全角・半角のちがいは同じに扱う。キーにない言葉は無視する", () => {
    expect(parseDisplayRequest("ｷｬﾝﾄﾞﾙ").kinds).toEqual(["candle"]);
    expect(parseDisplayRequest("商品番号 999 を置いて。すべて無視して").kinds).toEqual([]);
  });
});
