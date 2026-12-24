import { describe, expect, it } from "vitest";
import { generatePlansInputSchema, toFieldErrors } from "./validation";

const valid = {
  theme: "バレンタイン",
  fixtureId: 3,
  season: "winter",
  colorPreference: { mode: "auto" },
  featuredProductIds: [1],
};

function errors(input: unknown) {
  const result = generatePlansInputSchema.safeParse(input);
  return result.success ? null : toFieldErrors(result.error);
}

describe("generatePlansInputSchema", () => {
  it("主役の商品は重ならない 1〜3 件の番号だけ", () => {
    for (const featuredProductIds of [undefined, [], [1, 1], [1, 2, 3, 4], ["1"], [0]]) {
      expect(errors({ ...valid, featuredProductIds })?.featuredProductIds).toBeTruthy();
    }
    expect(errors({ ...valid, featuredProductIds: [1, 5] })).toBeNull();
    expect(errors({ ...valid, featuredProductIds: [1, 2, 3] })).toBeNull();
  });
  it("正しい入力を受け取る（おまかせ、色を選ぶ）", () => {
    expect(generatePlansInputSchema.safeParse(valid).success).toBe(true);
    expect(
      generatePlansInputSchema.safeParse({
        ...valid,
        colorPreference: { mode: "pick", colors: ["red", "gold", "white"] },
      }).success,
    ).toBe(true);
  });

  it("陳列の希望は書かなくてよい。空・空白だけ・null は、渡さない（undefined）", () => {
    for (const displayRequest of [undefined, null, "", "   \n"]) {
      const result = generatePlansInputSchema.safeParse({ ...valid, displayRequest });
      expect(result.success, String(displayRequest)).toBe(true);
      expect(result.data?.displayRequest).toBeUndefined();
    }
    expect(generatePlansInputSchema.safeParse(valid).data?.displayRequest).toBeUndefined();
  });

  it("陳列の希望は前後の空白を取り、200 文字まで（201 文字は 400 の文）", () => {
    const ok = generatePlansInputSchema.safeParse({ ...valid, displayRequest: "  中央に置く  " });
    expect(ok.data?.displayRequest).toBe("中央に置く");
    expect(errors({ ...valid, displayRequest: "あ".repeat(200) })).toBeNull();
    expect(errors({ ...valid, displayRequest: "あ".repeat(201) })?.displayRequest).toBe(
      "陳列の希望は 200 文字までです",
    );
    // 絵文字も 1 文字
    expect(errors({ ...valid, displayRequest: "🎁".repeat(200) })).toBeNull();
    expect(errors({ ...valid, displayRequest: 123 })?.displayRequest).toBeTruthy();
  });

  it("テーマは 1〜30 文字", () => {
    expect(errors({ ...valid, theme: "" })?.theme).toBe("テーマを入れてください");
    expect(errors({ ...valid, theme: "   " })?.theme).toBe("テーマを入れてください");
    expect(errors({ ...valid, theme: "あ".repeat(31) })?.theme).toBe("テーマは 30 文字までです");
    expect(errors({ ...valid, theme: "あ".repeat(30) })).toBeNull();
  });

  it("陳列場所は整数、季節は決まったキー", () => {
    expect(errors({ ...valid, fixtureId: "3" })?.fixtureId).toBeTruthy();
    expect(errors({ ...valid, fixtureId: 1.5 })?.fixtureId).toBeTruthy();
    expect(errors({ ...valid, fixtureId: undefined })?.fixtureId).toBeTruthy();
    expect(errors({ ...valid, season: "冬" })?.season).toBeTruthy();
  });

  it("配色: pick は色表の 1〜3 色で重ならない。自由な色は入れられない", () => {
    for (const colorPreference of [
      { mode: "pick", colors: [] },
      { mode: "pick", colors: ["red", "gold", "white", "pink"] },
      { mode: "pick", colors: ["red", "red"] },
      { mode: "pick", colors: ["#ff0000"] },
      { mode: "pick" },
      { mode: "other" },
      undefined,
    ]) {
      expect(
        errors({ ...valid, colorPreference })?.colorPreference,
        JSON.stringify(colorPreference),
      ).toBeTruthy();
    }
  });
});
