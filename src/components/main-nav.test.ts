import { describe, expect, it } from "vitest";
import { activeHref } from "./main-nav";

describe("activeHref（今開いている画面のメニュー）", () => {
  it("/plans と /plans/{id} は「陳列計画」。/plans/new は「陳列案を作る」だけ", () => {
    expect(activeHref("/plans")).toBe("/plans");
    expect(activeHref("/plans/12")).toBe("/plans");
    expect(activeHref("/plans/new")).toBe("/plans/new");
  });

  it("ほかの画面と、メニューにない画面", () => {
    expect(activeHref("/products")).toBe("/products");
    expect(activeHref("/fixtures")).toBe("/fixtures");
    expect(activeHref("/login")).toBeUndefined();
  });
});
