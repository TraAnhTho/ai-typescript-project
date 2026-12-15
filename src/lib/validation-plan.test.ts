import { describe, expect, it } from "vitest";
import { parseId, planTitleNoteSchema, savePlanInputSchema, toFieldErrors } from "./validation";

const plan = {
  conceptName: "やさしい赤の棚",
  colors: ["red", "gold"],
  mainProductId: 1,
  placements: [
    { productId: 1, zone: "tier", tier: 1, slot: 2 },
    { productId: 2, zone: "wall", slot: 1 },
  ],
  decorations: ["flowers"],
  reason: "赤を中心にまとめました。",
};
const body = {
  fixtureId: 3,
  theme: "バレンタイン",
  season: "winter",
  title: "2月の入口の棚",
  note: "",
  plan,
};

function errors(input: unknown) {
  const result = savePlanInputSchema.safeParse(input);
  return result.success ? null : toFieldErrors(result.error);
}

describe("savePlanInputSchema（陳列計画を保存する API の入力）", () => {
  it("選んだ 1 案だけで通る。空のメモは null、タイトルの前後の空白は取る", () => {
    const result = savePlanInputSchema.safeParse({ ...body, title: "  2月の棚  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("2月の棚");
      expect(result.data.note).toBeNull();
      expect(result.data.plan.placements).toHaveLength(2);
    }
  });

  it("wall と floor の tier が null でも通る（OpenAI の形）", () => {
    const withNull = { ...plan, placements: [{ productId: 2, zone: "wall", tier: null, slot: 1 }] };
    expect(errors({ ...body, plan: withNull })).toBeNull();
  });

  it("タイトルが空・空白だけ・51 文字のときは、タイトルの欄の文を返す", () => {
    expect(errors({ ...body, title: "" })?.title).toBe("タイトルを入れてください");
    expect(errors({ ...body, title: "   " })?.title).toBe("タイトルを入れてください");
    expect(errors({ ...body, title: "あ".repeat(51) })?.title).toBe("タイトルは 50 文字までです");
    expect(errors({ ...body, title: "あ".repeat(50) })).toBeNull();
  });

  it("メモは 200 文字まで", () => {
    expect(errors({ ...body, note: "あ".repeat(201) })?.note).toBe("メモは 200 文字までです");
    expect(errors({ ...body, note: "あ".repeat(200) })).toBeNull();
  });

  it("テーマ・季節・陳列場所の番号が正しくないとき", () => {
    expect(errors({ ...body, theme: "" })?.theme).toBe("テーマを入れてください");
    expect(errors({ ...body, season: "冬" })?.season).toBe("季節を選んでください");
    expect(errors({ ...body, fixtureId: "3" })?.fixtureId).toBe("陳列場所を選んでください");
    expect(errors({ ...body, fixtureId: 0 })?.fixtureId).toBe("陳列場所を選んでください");
  });

  it("案がない、または形が正しくないときは、案の欄の決まった文（英語の文は出さない）", () => {
    const fixed = "選んだ案の内容が正しくありません。もう一度、案を作ってください。";
    expect(errors({ ...body, plan: undefined })?.plan).toBe(fixed);
    expect(errors({ ...body, plan: { ...plan, placements: "x" } })?.plan).toBe(fixed);
    expect(errors({ ...body, plan: { ...plan, mainProductId: "1" } })?.plan).toBe(fixed);
    expect(errors({ ...body, plan: { ...plan, reason: 5 } })?.plan).toBe(fixed);
  });

  it("値の決まり（色表、区画の範囲など）は、ここでは見ない（checkPlan が見る）", () => {
    expect(errors({ ...body, plan: { ...plan, colors: ["#ff0000"] } })).toBeNull();
    expect(errors({ ...body, plan: { ...plan, reason: "あ".repeat(201) } })).toBeNull();
  });
});

describe("planTitleNoteSchema", () => {
  it("タイトルとメモだけを見る", () => {
    expect(planTitleNoteSchema.safeParse({ title: "a", note: "" }).success).toBe(true);
    expect(planTitleNoteSchema.safeParse({ title: "", note: "" }).success).toBe(false);
  });
});

describe("parseId", () => {
  it("正の整数だけ通す。ほかは null", () => {
    expect(parseId("12")).toBe(12);
    expect(parseId("2147483647")).toBe(2147483647);
    for (const raw of [
      "0",
      "-1",
      "01",
      "1.5",
      "abc",
      "1e3",
      "",
      " 1",
      "2147483648",
      "99999999999",
    ]) {
      expect(parseId(raw), raw).toBeNull();
    }
  });
});
