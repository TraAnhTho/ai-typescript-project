import { describe, expect, it } from "vitest";
import { fixtureInputSchema, productInputSchema, toFieldErrors } from "./validation";

const validProduct = {
  name: "ローズのせっけん",
  kind: "bath_soap",
  color: "pink",
  season: "winter",
  note: "",
};

function productErrors(input: unknown) {
  const result = productInputSchema.safeParse(input);
  return result.success ? null : toFieldErrors(result.error);
}

describe("productInputSchema", () => {
  it("正しい入力は通る。メモが空なら null になる", () => {
    const result = productInputSchema.safeParse(validProduct);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.note).toBeNull();
  });

  it("名前が空、または 30 文字より長いと、その欄の文を返す", () => {
    expect(productErrors({ ...validProduct, name: "" })?.name).toBe("商品名を入れてください");
    expect(productErrors({ ...validProduct, name: "   " })?.name).toBe("商品名を入れてください");
    expect(productErrors({ ...validProduct, name: "あ".repeat(31) })?.name).toBe(
      "商品名は 30 文字までです",
    );
    expect(productErrors({ ...validProduct, name: "あ".repeat(30) })).toBeNull();
  });

  it("メモは 200 文字まで", () => {
    expect(productErrors({ ...validProduct, note: "あ".repeat(201) })?.note).toBe(
      "メモは 200 文字までです",
    );
    expect(productErrors({ ...validProduct, note: "あ".repeat(200) })).toBeNull();
  });

  it("種類・色・季節は、決まったキーだけ", () => {
    const errors = productErrors({ ...validProduct, kind: "", color: "ruby", season: undefined });
    expect(errors).toEqual({
      kind: "種類を選んでください",
      color: "色を選んでください",
      season: "季節を選んでください",
    });
  });
});

const validFixture = {
  name: "入口の棚",
  kind: "shelf",
  tiers: 3,
  slotsPerTier: 4,
  wallSlots: 2,
  floorSlots: 2,
  note: "",
};

function fixtureErrors(input: unknown) {
  const result = fixtureInputSchema.safeParse(input);
  return result.success ? null : toFieldErrors(result.error);
}

describe("fixtureInputSchema", () => {
  it("正しい入力は通る。壁と床を送らないときは 0 になる", () => {
    expect(fixtureErrors(validFixture)).toBeNull();
    const result = fixtureInputSchema.safeParse({
      name: "窓",
      kind: "window",
      tiers: 1,
      slotsPerTier: 2,
    });
    expect(result.success && [result.data.wallSlots, result.data.floorSlots]).toEqual([0, 0]);
  });

  it("棚: 段は 1〜5、区画は 1〜6", () => {
    expect(fixtureErrors({ ...validFixture, tiers: 6 })?.tiers).toBe("段の数は 1 から 5 までです");
    expect(fixtureErrors({ ...validFixture, tiers: 0 })?.tiers).toBeTruthy();
    expect(fixtureErrors({ ...validFixture, slotsPerTier: 7 })?.slotsPerTier).toBeTruthy();
    expect(fixtureErrors({ ...validFixture, tiers: 5, slotsPerTier: 6 })).toBeNull();
  });

  it("テーブル: 段は 1 のみ、区画は 1〜8", () => {
    const table = { ...validFixture, kind: "table", tiers: 1, slotsPerTier: 8 };
    expect(fixtureErrors(table)).toBeNull();
    expect(fixtureErrors({ ...table, tiers: 2 })?.tiers).toBe("テーブルの段の数は 1 です");
    expect(fixtureErrors({ ...table, slotsPerTier: 9 })?.slotsPerTier).toBeTruthy();
  });

  it("窓際: 段は 1〜2、区画は 1〜6", () => {
    const win = { ...validFixture, kind: "window", tiers: 2, slotsPerTier: 6 };
    expect(fixtureErrors(win)).toBeNull();
    expect(fixtureErrors({ ...win, tiers: 3 })?.tiers).toBeTruthy();
    expect(fixtureErrors({ ...win, slotsPerTier: 7 })?.slotsPerTier).toBeTruthy();
  });

  it("壁と床の区画は 0〜4", () => {
    expect(fixtureErrors({ ...validFixture, wallSlots: 5 })?.wallSlots).toBeTruthy();
    expect(fixtureErrors({ ...validFixture, floorSlots: -1 })?.floorSlots).toBeTruthy();
    expect(fixtureErrors({ ...validFixture, wallSlots: 4, floorSlots: 4 })).toBeNull();
  });

  it("名前は 1〜30 文字、メモは 100 文字まで、数は整数", () => {
    expect(fixtureErrors({ ...validFixture, name: "" })?.name).toBe("名前を入れてください");
    expect(fixtureErrors({ ...validFixture, name: "あ".repeat(31) })?.name).toBe(
      "名前は 30 文字までです",
    );
    expect(fixtureErrors({ ...validFixture, note: "あ".repeat(101) })?.note).toBe(
      "メモは 100 文字までです",
    );
    expect(fixtureErrors({ ...validFixture, tiers: 1.5 })?.tiers).toBeTruthy();
    expect(fixtureErrors({ ...validFixture, kind: "garage" })?.kind).toBe("種類を選んでください");
  });

  it("ほかの項目が間違っていても、範囲の間違いも一緒に返す", () => {
    const errors = fixtureErrors({ ...validFixture, name: "", tiers: 9 });
    expect(Object.keys(errors ?? {}).sort()).toEqual(["name", "tiers"]);
  });
});
