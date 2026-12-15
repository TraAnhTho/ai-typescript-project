// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../tests/fixtures/valentine";
import type { DisplayPlanView } from "@/lib/display-plans";
import { PlanDetail } from "./plan-detail";
import { PlanList } from "./plan-list";

afterEach(cleanup);

const products = VALENTINE_PRODUCTS;
const [candle, , , , bear] = products;

function makePlan(overrides: Partial<DisplayPlanView> = {}): DisplayPlanView {
  return {
    id: 12,
    title: "2月の入口の棚",
    theme: "バレンタイン",
    season: "winter",
    conceptName: "ハートの贈り物",
    colors: ["red", "gold"],
    mainProductId: candle.id,
    placements: [
      { productId: candle.id, zone: "tier", tier: 1, slot: 2 },
      { productId: bear.id, zone: "floor", slot: 1 },
    ],
    decorations: ["flowers", "string_lights"],
    reason: "赤と金で、あたたかくまとめました。",
    note: "店長に確認する",
    createdAt: new Date("2026-11-23T05:30:00Z"),
    fixture: { id: 7, ...VALENTINE_FIXTURE },
    ...overrides,
  };
}

describe("PlanDetail（保存した陳列計画の詳細）", () => {
  it("テーマ、陳列場所の名前と種類、保存した日時（日本時間）、メモ、配色、主役の名前、飾り、理由が出る", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("バレンタイン");
    expect(text).toContain(`${VALENTINE_FIXTURE.name}（棚）`);
    expect(text).toContain("2026/11/23 14:30");
    expect(text).toContain("店長に確認する");
    expect(text).toContain("ハートの贈り物");
    expect(text).toContain("赤");
    expect(text).toContain("金");
    expect(text).toContain(candle.name);
    expect(text).toContain("花");
    expect(text).toContain("ライト");
    expect(text).toContain("赤と金で、あたたかくまとめました。");
    expect(text).toContain("プレビューは、完成のイメージを見るための参考です。");
    expect(text).not.toContain("主役の商品なし");
  });

  it("プレビューに、置いた商品と、保存した飾りが出る。直す・保存・削除のボタンはない", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    const preview = screen.getByRole("img", { name: /^2月の入口の棚のプレビュー/ });
    expect(preview.querySelectorAll("g[data-zone]")).toHaveLength(2);
    expect(preview.querySelectorAll('[data-decoration="flowers"]')).toHaveLength(1);
    expect(preview.querySelectorAll('[data-decoration="string_lights"]')).toHaveLength(1);
    expect(preview.querySelectorAll("g[data-main]")).toHaveLength(1);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
  });

  it("メモも飾りもないときは「なし」と出る", () => {
    render(
      <PlanDetail
        plan={makePlan({ note: null, decorations: [], theme: "春の新作" })}
        products={products}
      />,
    );
    const note = screen.getByText("メモ").closest("div")!;
    expect(note.textContent).toContain("なし");
    const decorations = screen.getByText("飾り").closest("div")!;
    expect(decorations.textContent).toContain("なし");
  });

  it("消された商品の区画は空として出て、主役だった商品なら「主役の商品なし」", () => {
    const without = products.filter((p) => p.id !== candle.id);
    render(<PlanDetail plan={makePlan()} products={without} />);
    const preview = screen.getByRole("img", { name: /のプレビュー/ });
    expect(preview.querySelectorAll("g[data-zone]")).toHaveLength(1);
    expect(preview.querySelectorAll("g[data-main]")).toHaveLength(0);
    const main = screen.getByText("主役の商品").closest("div")!;
    expect(main.textContent).toContain("主役の商品なし");
  });

  it("主役の商品が置き場所に入っていないときも「主役の商品なし」（商品は今もある）", () => {
    const plan = makePlan({ placements: [{ productId: bear.id, zone: "floor", slot: 1 }] });
    render(<PlanDetail plan={plan} products={products} />);
    expect(screen.getByText("主役の商品").closest("div")!.textContent).toContain("主役の商品なし");
    expect(document.body.textContent).not.toContain("★ は");
  });
});

describe("PlanList（陳列計画の一覧）", () => {
  it("1 行に、タイトル、テーマ、陳列場所の名前、日時、小さなプレビューが出て、行全体が詳細へのリンク", () => {
    const plans = [makePlan({ id: 12 }), makePlan({ id: 9, title: "古い計画", note: null })];
    render(<PlanList plans={plans} products={products} />);

    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    const first = within(rows[0]);
    expect(first.getByRole("link").getAttribute("href")).toBe("/plans/12");
    expect(first.getByRole("heading", { level: 2 }).textContent).toBe("2月の入口の棚");
    expect(rows[0].textContent).toContain("バレンタイン");
    expect(rows[0].textContent).toContain(VALENTINE_FIXTURE.name);
    expect(rows[0].textContent).toContain("2026/11/23 14:30");
    expect(first.getByRole("img").querySelectorAll("g[data-zone]")).toHaveLength(2);
    expect(within(rows[1]).getByRole("link").getAttribute("href")).toBe("/plans/9");
  });
});
