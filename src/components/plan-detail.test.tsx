// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../tests/fixtures/valentine";
import type { DisplayPlanView } from "@/lib/display-plans";
import { PlanDetail } from "./plan-detail";
import { PlanList } from "./plan-list";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  router.push.mockReset();
  router.refresh.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

const previewOf = () => screen.getByRole("img", { name: /のプレビュー/ });
const cell = (label: string) => screen.getByRole("button", { name: new RegExp(`^${label}：`) });
const cellText = (label: string) => cell(label).getAttribute("aria-label")!.split("：")[1];
const brush = (name: string) => screen.getByRole("button", { name: `${name}を置く` });
const erase = () => screen.getByRole("button", { name: "空にする" });
// 商品のボタンを選んで、区画をタップする（置く）
function place(name: string, ...labels: string[]) {
  fireEvent.click(brush(name));
  for (const label of labels) fireEvent.click(cell(label));
}
function clear(...labels: string[]) {
  fireEvent.click(erase());
  for (const label of labels) fireEvent.click(cell(label));
}

describe("PlanDetail（保存した陳列計画の詳細）", () => {
  it("テーマ、陳列場所の名前と種類、保存した日時（日本時間）、配色、主役の名前、飾り、理由が出る", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("バレンタイン");
    expect(text).toContain(`${VALENTINE_FIXTURE.name}（棚）`);
    expect(text).toContain("2026/11/23 14:30");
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

  it("タイトルとメモの欄に今の値が入り、保存と削除のボタンがある", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    expect((screen.getByLabelText(/タイトル/) as HTMLInputElement).value).toBe("2月の入口の棚");
    expect((screen.getByLabelText("メモ") as HTMLTextAreaElement).value).toBe("店長に確認する");
    expect(screen.getByRole("button", { name: "保存" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "削除する" })).toBeTruthy();
  });

  it("プレビューに、置いた商品と、保存した飾りが出る", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    const preview = screen.getByRole("img", { name: /^2月の入口の棚のプレビュー/ });
    expect(preview.querySelectorAll("g[data-zone]")).toHaveLength(2);
    expect(preview.querySelectorAll('[data-decoration="flowers"]')).toHaveLength(1);
    expect(preview.querySelectorAll('[data-decoration="string_lights"]')).toHaveLength(1);
    expect(preview.querySelectorAll("g[data-main]")).toHaveLength(1);
  });

  it("すべての区画（壁・各段・床）にタップできるボタンがあり、置く商品のボタンは、この計画の商品だけ", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    // 壁 2 + 3 段 × 4 + 床 2
    expect(screen.getAllByRole("button", { name: /番目：/ })).toHaveLength(16);
    expect(cellText("1 段目の 2 番目")).toBe(candle.name);
    expect(cellText("壁の 1 番目")).toBe("空");
    expect(cellText("床の 1 番目")).toBe(bear.name);
    expect(screen.queryByRole("combobox")).toBeNull();
    // 商品のボタンは、置いてある 2 つだけ。ほかの商品や、使っていない商品は出ない
    expect(screen.getAllByRole("button", { name: /を置く$/ })).toHaveLength(2);
    expect(erase()).toBeTruthy();
  });

  it("商品を選んで区画をタップすると、プレビューがその場で変わる（保存はしない）。同じ商品を複数の区画に置ける", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PlanDetail plan={makePlan()} products={products} />);
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(2);

    place(candle.name, "壁の 1 番目", "2 段目の 1 番目");
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(4);
    expect(cellText("壁の 1 番目")).toBe(candle.name);

    clear("床の 1 番目");
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(3);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("商品のある区画をタップして、動かす先をタップすると、動く。先に商品があれば入れ替わる", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    expect(document.body.textContent).toContain("商品のある区画をタップしてから");

    fireEvent.click(cell("1 段目の 2 番目"));
    expect(cell("1 段目の 2 番目").getAttribute("aria-pressed")).toBe("true");
    expect(document.body.textContent).toContain(`「${candle.name}」を動かす先`);
    fireEvent.click(cell("2 段目の 3 番目"));
    expect(cellText("1 段目の 2 番目")).toBe("空");
    expect(cellText("2 段目の 3 番目")).toBe(candle.name);
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(2);

    fireEvent.click(cell("2 段目の 3 番目"));
    fireEvent.click(cell("床の 1 番目"));
    expect(cellText("2 段目の 3 番目")).toBe(bear.name);
    expect(cellText("床の 1 番目")).toBe(candle.name);
  });

  it("空の区画は動かせない。同じ区画をもう一度タップすると、やめられる", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    fireEvent.click(cell("壁の 1 番目"));
    expect(cell("壁の 1 番目").getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(cell("1 段目の 2 番目"));
    fireEvent.click(cell("1 段目の 2 番目"));
    expect(cell("1 段目の 2 番目").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(cell("壁の 1 番目"));
    expect(cellText("壁の 1 番目")).toBe("空");
    expect(cellText("1 段目の 2 番目")).toBe(candle.name);
  });

  it("商品のボタンをもう一度押すと選びが外れる。「もとに戻す」で、保存した置き場所に戻る", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    expect(screen.queryByRole("button", { name: "置き場所をもとに戻す" })).toBeNull();

    fireEvent.click(brush(bear.name));
    expect(brush(bear.name).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(brush(bear.name));
    expect(brush(bear.name).getAttribute("aria-pressed")).toBe("false");

    place(bear.name, "壁の 1 番目");
    clear("1 段目の 2 番目");
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "置き場所をもとに戻す" }));
    expect(cellText("壁の 1 番目")).toBe("空");
    expect(cellText("1 段目の 2 番目")).toBe(candle.name);
    expect(screen.queryByRole("button", { name: "置き場所をもとに戻す" })).toBeNull();
  });
  it("保存を押すと、タイトル、メモ、置き場所（空の区画は入れない）を PATCH で送り、画面を読み直す", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PlanDetail plan={makePlan()} products={products} />);

    fireEvent.change(screen.getByLabelText(/タイトル/), { target: { value: "  新しい題  " } });
    fireEvent.change(screen.getByLabelText("メモ"), { target: { value: "" } });
    clear("1 段目の 2 番目");
    place(bear.name, "壁の 2 番目");
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/plans/12");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({
      title: "新しい題",
      note: null,
      placements: [
        { productId: bear.id, zone: "wall", slot: 2 },
        { productId: bear.id, zone: "floor", slot: 1 },
      ],
    });
    expect(screen.getByRole("status").textContent).toBe("保存しました。");
  });

  it.each([
    [
      "タイトル",
      () => fireEvent.change(screen.getByLabelText(/タイトル/), { target: { value: "直した" } }),
    ],
    [
      "メモ",
      () => fireEvent.change(screen.getByLabelText("メモ"), { target: { value: "直した" } }),
    ],
    ["置き場所", () => place(bear.name, "壁の 2 番目")],
  ])(
    "保存したあとに%sを直すと「保存しました。」は消え、もう一度保存すると出る",
    async (_, edit) => {
      const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
      vi.stubGlobal("fetch", fetchMock);
      render(<PlanDetail plan={makePlan()} products={products} />);

      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      await waitFor(() => expect(screen.getByText("保存しました。")).toBeTruthy());

      edit();
      expect(screen.queryByText("保存しました。")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      await waitFor(() => expect(screen.getByText("保存しました。")).toBeTruthy());
      expect(fetchMock).toHaveBeenCalledTimes(2);
    },
  );
  it("タイトルが空のときは、赤い文字で理由が出て、送らない", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<PlanDetail plan={makePlan()} products={products} />);
    fireEvent.change(screen.getByLabelText(/タイトル/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByText("タイトルを入れてください")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("保存が失敗したときは、サーバーの文を出し、「保存しました」は出ない", async () => {
    const body = JSON.stringify({
      error: "入力を確かめてください。",
      fieldErrors: { placements: "商品の置き場所が正しくありません。" },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status: 400 })));
    render(<PlanDetail plan={makePlan()} products={products} />);
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("商品の置き場所が正しくありません。")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("削除は、はい／いいえを聞く。「いいえ」では何も送らず、「はい」で DELETE して一覧へ戻る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PlanDetail plan={makePlan()} products={products} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    expect(screen.getByText("削除しますか？")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(screen.queryByText("削除しますか？")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/plans"));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/plans/12");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });

  it("削除に失敗したときは、一覧へ移らない", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<PlanDetail plan={makePlan()} products={products} />);
    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    expect(await screen.findByText("削除できませんでした。もう一度お試しください。")).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("消された商品の区画は空として出て、主役だった商品なら「主役の商品なし」", () => {
    const without = products.filter((p) => p.id !== candle.id);
    render(<PlanDetail plan={makePlan()} products={without} />);
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(1);
    expect(previewOf().querySelectorAll("g[data-main]")).toHaveLength(0);
    expect(cellText("1 段目の 2 番目")).toBe("空");
    const main = screen.getByText("主役の商品").closest("div")!;
    expect(main.textContent).toContain("主役の商品なし");
  });

  it("主役の商品が置き場所に入っていないときも「主役の商品なし」（商品は今もある）", () => {
    const plan = makePlan({ placements: [{ productId: bear.id, zone: "floor", slot: 1 }] });
    render(<PlanDetail plan={plan} products={products} />);
    expect(screen.getByText("主役の商品").closest("div")!.textContent).toContain("主役の商品なし");
    expect(document.body.textContent).not.toContain("★ は");
  });

  it("主役の商品をすべての区画から外すと「主役の商品なし」になり、また置くと名前が出る。飾りは変わらない", () => {
    render(<PlanDetail plan={makePlan()} products={products} />);
    clear("1 段目の 2 番目");
    expect(screen.getByText("主役の商品").closest("div")!.textContent).toContain("主役の商品なし");
    expect(previewOf().querySelectorAll('[data-decoration="flowers"]')).toHaveLength(1);

    place(candle.name, "2 段目の 3 番目");
    expect(screen.getByText("主役の商品").closest("div")!.textContent).toContain(candle.name);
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

describe("PlanDetail（消された商品）", () => {
  const manySlots = makePlan({
    placements: [
      { productId: candle.id, zone: "wall", slot: 1 },
      { productId: candle.id, zone: "tier", tier: 1, slot: 2 },
      { productId: candle.id, zone: "tier", tier: 3, slot: 4 },
      { productId: bear.id, zone: "floor", slot: 1 },
    ],
  });
  const without = products.filter((p) => p.id !== candle.id);

  it("主役の商品が複数の区画にあっても、すべて空で出て、「主役の商品なし」になる", () => {
    render(<PlanDetail plan={manySlots} products={without} />);
    expect(previewOf().querySelectorAll("g[data-zone]")).toHaveLength(1);
    expect(cellText("壁の 1 番目")).toBe("空");
    expect(cellText("1 段目の 2 番目")).toBe("空");
    expect(cellText("3 段目の 4 番目")).toBe("空");
    expect(cellText("床の 1 番目")).toBe(bear.name);
    expect(screen.getByText("主役の商品").closest("div")!.textContent).toContain("主役の商品なし");
  });

  it("そのあとも保存できる（消された商品の番号は送らない）", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PlanDetail plan={manySlots} products={without} />);

    fireEvent.change(screen.getByLabelText(/タイトル/), { target: { value: "直した題" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      title: "直した題",
      note: "店長に確認する",
      placements: [{ productId: bear.id, zone: "floor", slot: 1 }],
    });
  });
});
