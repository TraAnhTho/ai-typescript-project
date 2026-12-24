// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../tests/fixtures/valentine";
import { mockGeneratePlans } from "@/lib/ai/mocks/generate-plans";
import { PlanGenerator, type GeneratorFixture } from "./plan-generator";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));

const products = VALENTINE_PRODUCTS;
const fixtures: GeneratorFixture[] = [
  { id: 7, ...VALENTINE_FIXTURE },
  {
    id: 8,
    name: "窓のところ",
    kind: "window",
    tiers: 1,
    slotsPerTier: 4,
    wallSlots: 0,
    floorSlots: 0,
  },
];

const plans = mockGeneratePlans({
  theme: "バレンタイン",
  season: "winter",
  colorPreference: { mode: "auto" },
  fixture: VALENTINE_FIXTURE,
  products,
  featuredProductIds: [1, 5],
});

const FAILURE = "案を作れませんでした。もう一度お試しください。";
const TIMEOUT = "AI の応答に時間がかかっています。もう一度お試しください。";

beforeEach(() => {
  vi.useFakeTimers();
  push.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(props: Partial<Parameters<typeof PlanGenerator>[0]> = {}) {
  return render(<PlanGenerator products={products} fixtures={fixtures} {...props} />);
}

function fillTheme(value = "バレンタイン") {
  fireEvent.change(screen.getByLabelText(/テーマ/), { target: { value } });
}

function selectFeatured() {
  fireEvent.click(screen.getByRole("checkbox", { name: /ローズの香りキャンドル/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /ハートを持つくま/ }));
}

const generateButton = () => screen.getByRole("button", { name: /AI で 3 案を作る|作成中/ });

// 応答を、あとから返せる fetch（abort で AbortError になる）
function pendingFetch() {
  let resolve: (r: Response) => void = () => {};
  const fn = vi.fn((_url: string, init?: RequestInit) => {
    return new Promise<Response>((res, rej) => {
      resolve = res;
      init?.signal?.addEventListener("abort", () =>
        rej(new DOMException("The operation was aborted.", "AbortError")),
      );
    });
  });
  vi.stubGlobal("fetch", fn);
  return { fn, respond: (r: Response) => resolve(r) };
}

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe("PlanGenerator: 入力", () => {
  it("はじめは、季節が通年、配色がおまかせ。陳列場所に種類が出る", () => {
    setup();
    expect((screen.getByRole("radio", { name: "通年" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "おまかせ" }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(screen.getByRole("option", { name: "入口の棚（棚）" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "窓のところ（窓際）" })).toBeTruthy();
    expect(screen.getByText("0/30")).toBeTruthy();
    expect(screen.getAllByRole("checkbox")).toHaveLength(products.length);
    expect((generateButton() as HTMLButtonElement).disabled).toBe(true);
    expect(generateButton().className).toContain("bg-ai");
  });

  it("「色を選ぶ」で 24 色が出て、選べるのは 3 色まで", () => {
    setup();
    fireEvent.click(screen.getByRole("radio", { name: "色を選ぶ" }));
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.filter((box) => box.name === "plan-colors")).toHaveLength(24);
    for (const name of ["赤", "金", "白"]) fireEvent.click(screen.getByRole("checkbox", { name }));
    expect(screen.getByRole("checkbox", { name: "黒" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "金" }));
    expect(screen.getByRole("checkbox", { name: "黒" }).hasAttribute("disabled")).toBe(false);
  });

  it("テーマが空のときは、欄の下に理由が出て、API は呼ばれない", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setup();
    selectFeatured();
    fireEvent.click(generateButton());
    expect(screen.getByText("テーマを入れてください")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("陳列の希望は任意の欄。必須の印がなく、例と文字数（0/200）が出る", () => {
    setup();
    const box = screen.getByLabelText("陳列の希望") as HTMLTextAreaElement;
    expect(box.tagName).toBe("TEXTAREA");
    expect(box.required).toBe(false);
    expect(box.closest("div")!.parentElement!.textContent).not.toContain("必須");
    expect(
      screen.getByText(
        "書かなくてもかまいません。例: キャンドルとチョコを中央に置き、ピンクの飾りを使ってください",
      ),
    ).toBeTruthy();
    expect(screen.getByText("0/200")).toBeTruthy();
    fireEvent.change(box, { target: { value: "ピンクの飾りで" } });
    expect(screen.getByText("7/200")).toBeTruthy();
  });

  it("陳列の希望が 200 文字を超えると、欄の下に理由が出て、API は呼ばれない", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.change(screen.getByLabelText("陳列の希望"), { target: { value: "あ".repeat(201) } });
    fireEvent.click(generateButton());
    expect(screen.getByText("陳列の希望は 200 文字までです")).toBeTruthy();
    expect(screen.getByLabelText("陳列の希望").getAttribute("aria-invalid")).toBe("true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("色を選ぶのに 1 色も選んでいないときは、理由が出る", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(screen.getByRole("radio", { name: "色を選ぶ" }));
    fireEvent.click(generateButton());
    expect(screen.getByText("色を 1〜3 色選んでください")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("PlanGenerator: 商品か陳列場所がないとき", () => {
  for (const [label, props] of [
    ["商品が 0 件", { products: [] }],
    ["陳列場所が 0 件", { fixtures: [] }],
  ] as [string, Partial<Parameters<typeof PlanGenerator>[0]>][]) {
    it(`${label}: 案内とリンクが出て、ボタンは押せない`, () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      setup(props);
      expect(
        screen.getByText("陳列計画を作るには、商品と陳列場所をそれぞれ 1 件以上登録してください"),
      ).toBeTruthy();
      expect(screen.getByRole("link", { name: "商品の一覧" }).getAttribute("href")).toBe(
        "/products",
      );
      expect(screen.getByRole("link", { name: "陳列場所の一覧" }).getAttribute("href")).toBe(
        "/fixtures",
      );
      const button = generateButton() as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
      fireEvent.submit(button.closest("form")!);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }

  it("両方あるときは、案内もリンクも出ない", () => {
    setup();
    expect(screen.queryByRole("link", { name: "商品の一覧" })).toBeNull();
  });
});

describe("PlanGenerator: 作成中", () => {
  it("作成中は「作成中…」で、ボタンと入力欄が使えない。何回押しても API は 1 回", async () => {
    const { fn } = pendingFetch();
    setup();
    fillTheme();
    selectFeatured();
    const button = generateButton();

    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.submit(button.closest("form")!);
    fireEvent.click(generateButton());
    await flush();

    expect(fn).toHaveBeenCalledTimes(1);
    const busy = screen.getByRole("button", { name: "作成中…" }) as HTMLButtonElement;
    expect(busy.disabled).toBe(true);
    expect(screen.getByLabelText(/テーマ/).matches(":disabled")).toBe(true);
    expect(screen.getByLabelText(/陳列場所/).matches(":disabled")).toBe(true);
    expect(screen.getByRole("radio", { name: "冬" }).matches(":disabled")).toBe(true);

    const [url, init] = fn.mock.calls[0];
    expect(url).toBe("/api/plans/generate");
    expect(JSON.parse(init!.body as string)).toEqual({
      theme: "バレンタイン",
      fixtureId: 7,
      season: "all",
      colorPreference: { mode: "auto" },
      featuredProductIds: [1, 5],
    });
  });

  it("陳列の希望: 前後の空白を取って送る。空・空白だけのときは、送らない", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ plans }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();

    fireEvent.change(screen.getByLabelText("陳列の希望"), {
      target: { value: "  キャンドルとチョコを中央に置き、ピンクの飾りを使ってください \n" },
    });
    fireEvent.click(generateButton());
    await flush();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      theme: "バレンタイン",
      fixtureId: 7,
      season: "all",
      colorPreference: { mode: "auto" },
      featuredProductIds: [1, 5],
      displayRequest: "キャンドルとチョコを中央に置き、ピンクの飾りを使ってください",
    });

    for (const blank of ["", "   "]) {
      fireEvent.change(screen.getByLabelText("陳列の希望"), { target: { value: blank } });
      fireEvent.click(generateButton());
      await flush();
      const sent = JSON.parse(fetchMock.mock.calls.at(-1)![1].body);
      expect("displayRequest" in sent).toBe(false);
    }
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("60 秒たつと「もう少しお待ちください」が出る。59 秒では出ない", async () => {
    pendingFetch();
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(59_999);
    });
    expect(screen.queryByText("もう少しお待ちください")).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText("もう少しお待ちください")).toBeTruthy();
    expect(screen.queryByText(TIMEOUT)).toBeNull();
  });

  it("120 秒で、通信をやめて、時間切れの失敗を出す", async () => {
    pendingFetch();
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(119_999);
    });
    expect(screen.queryByText(TIMEOUT)).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByText(TIMEOUT)).toBeTruthy();
    expect(screen.queryByText("もう少しお待ちください")).toBeNull();
    expect(screen.getByRole("button", { name: "もう一度作る" })).toBeTruthy();
    expect((generateButton() as HTMLButtonElement).disabled).toBe(false);
  });

  it("120 秒より前に失敗が返ったときは、待たずにすぐ出る", async () => {
    const { respond } = pendingFetch();
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(screen.getByText("もう少しお待ちください")).toBeTruthy();
    respond(Response.json({ error: FAILURE }, { status: 502 }));
    await flush();

    expect(screen.getByText(FAILURE)).toBeTruthy();
    expect(screen.queryByText("もう少しお待ちください")).toBeNull();
    expect(generateButton().hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "もう一度作る" })).toBeTruthy();
  });

  it("サーバーの 504 の文もそのまま出る", async () => {
    const { respond } = pendingFetch();
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    respond(Response.json({ error: TIMEOUT }, { status: 504 }));
    await flush();
    expect(screen.getByText(TIMEOUT)).toBeTruthy();
  });
});

describe("PlanGenerator: 失敗と成功", () => {
  it.each([
    ["上流のエラー文", 502, { error: "mock-secret-detail" }, FAILURE],
    ["時間切れと内部のエラー文", 504, { error: "mock-secret-detail" }, TIMEOUT],
    [
      "入力エラーと内部のエラー文",
      400,
      { error: "mock-secret-detail" },
      "入力を確かめてください。",
    ],
    ["空の案", 200, { plans: [] }, FAILURE],
    ["表示できない案", 200, { plans: [null, null, null] }, FAILURE],
  ])("%s では決まった文だけを出して入力を戻す", async (_, status, body, message) => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();

    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText("mock-secret-detail")).toBeNull();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "作成中…" })).toBeNull();
    expect(generateButton().hasAttribute("disabled")).toBe(false);
    expect(screen.getByLabelText(/テーマ/).matches(":disabled")).toBe(false);
    expect(screen.getByRole("button", { name: "もう一度作る" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("失敗すると、入力は残り、前の案は出ず、「もう一度作る」を押したときだけ、もう一度呼ばれる", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ plans }))
      .mockResolvedValueOnce(Response.json({ error: FAILURE }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ plans }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme("クリスマス");
    selectFeatured();
    fireEvent.change(screen.getByLabelText(/陳列場所/), { target: { value: "8" } });

    fireEvent.click(generateButton());
    await flush();
    expect(screen.getAllByRole("tab")).toHaveLength(3);

    // もう一度押すと、失敗して、前の 3 案は消える
    fireEvent.click(generateButton());
    await flush();
    expect(screen.getByText(FAILURE)).toBeTruthy();
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect((screen.getByLabelText(/テーマ/) as HTMLInputElement).value).toBe("クリスマス");
    expect((screen.getByLabelText(/陳列場所/) as HTMLSelectElement).value).toBe("8");

    // 失敗のあと、自動では呼び直されない
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "もう一度作る" }));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toMatchObject({
      theme: "クリスマス",
      fixtureId: 8,
    });
    expect(screen.queryByText(FAILURE)).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
  });

  it("通信できなかったときも、決まった文を出す", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("mock-secret-detail"));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();
    expect(screen.getByText(FAILURE)).toBeTruthy();
    expect(screen.queryByText("mock-secret-detail")).toBeNull();
    expect(generateButton().hasAttribute("disabled")).toBe(false);
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("前の主役を外すと、作り直すまで前の案と保存欄を表示しない", async () => {
    const oldPlans = mockGeneratePlans({
      theme: "バレンタイン",
      season: "winter",
      colorPreference: { mode: "auto" },
      fixture: VALENTINE_FIXTURE,
      products,
      featuredProductIds: [11, 1, 5],
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ plans: oldPlans }))
      .mockResolvedValueOnce(Response.json({ plans }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    const card = screen.getByRole("checkbox", { name: /メッセージカード/ });
    fireEvent.click(card);
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();
    expect(
      screen
        .getByRole("tabpanel")
        .querySelector('g[data-main="true"]')
        ?.getAttribute("data-product-id"),
    ).toBe("11");
    fireEvent.click(screen.getByRole("button", { name: "この案を選ぶ" }));

    fireEvent.click(card);
    expect(screen.getByRole("status").textContent).toContain("今の選択でもう一度");
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(screen.queryByRole("button", { name: "保存" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(generateButton());
    await flush();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).featuredProductIds).toEqual([1, 5]);
    const panel = screen.getByRole("tabpanel");
    expect(panel.textContent).not.toContain("メッセージカード");
    expect(panel.querySelector('g[data-product-id="11"]')).toBeNull();
    expect(screen.queryByText(/今の選択でもう一度/)).toBeNull();
  });

  it("スタジオのタブを切り替えると、追加通信なしでプレビューと詳細が変わる", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ plans }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fillTheme();
    selectFeatured();
    const rabbit = screen.getByRole("checkbox", { name: /白いうさぎ/ });
    expect(rabbit.hasAttribute("disabled")).toBe(false);
    fireEvent.click(rabbit);
    expect(screen.getByRole("checkbox", { name: /ペアマグカップ/ }).hasAttribute("disabled")).toBe(
      true,
    );
    fireEvent.click(rabbit);
    fireEvent.click(generateButton());
    await flush();

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["案 1", "案 2", "案 3"]);
    expect(screen.getAllByRole("img", { name: /^案 \d のプレビュー/ })).toHaveLength(1);
    expect(screen.getByText(/参考です/)).toBeTruthy();
    // 「この案を選ぶ」は、右の詳細（今のタブの案）の中にだけある
    const choose = screen.getByRole("button", { name: "この案を選ぶ" });
    expect(choose.closest('[role="tabpanel"]')).toBe(screen.getByRole("tabpanel"));
    expect(screen.queryByText("もう少しお待ちください")).toBeNull();

    for (const [i, plan] of plans.entries()) {
      fireEvent.click(tabs[i]);
      const card = screen.getByRole("tabpanel", { name: `案 ${i + 1}` });
      expect(card.textContent).toContain(plan.conceptName);
      expect(card.textContent).toContain(plan.reason);
      expect(card.textContent).toContain("ローズの香りキャンドル");
      expect(card.textContent).toContain("ハートを持つくま");
      expect(card.textContent).toContain("一番の主役");
      // 置いた商品の数だけ、イラストが区画に出る
      expect(card.querySelectorAll("g[data-zone]")).toHaveLength(plan.placements.length);
      expect(card.querySelectorAll("[data-decoration]")).toHaveLength(plan.decorations.length);
    }
    fireEvent.keyDown(tabs[2], { key: "ArrowRight" });
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("主役を 2 件選ぶと、3 案とも 2 件が光り、一番の主役に ★ が付く。バレンタインの背景も案ごとに変わる", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ plans })));
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();

    const motifs = ["heart-garland", "ribbon-bow", "petals"];
    const tabs = screen.getAllByRole("tab");
    for (const [i, plan] of plans.entries()) {
      fireEvent.click(tabs[i]);
      const card = screen.getByRole("tabpanel", { name: `案 ${i + 1}` });
      const lit = [...card.querySelectorAll("g[data-featured]")].map((g) =>
        Number(g.getAttribute("data-product-id")),
      );
      expect(new Set(lit)).toEqual(new Set([1, 5]));
      const mains = [...card.querySelectorAll("g[data-main]")];
      expect(mains.length).toBeGreaterThanOrEqual(1);
      for (const g of mains)
        expect(Number(g.getAttribute("data-product-id"))).toBe(plan.mainProductId);
      expect(card.querySelector("[data-seasonal-decor]")!.getAttribute("data-seasonal-decor")).toBe(
        motifs[i],
      );
      // 背景の飾りは、商品の区画にも、飾り（decorations）にも数えない
      expect(card.querySelectorAll("g[data-zone]")).toHaveLength(plan.placements.length);
      expect(card.querySelectorAll("[data-decoration]")).toHaveLength(plan.decorations.length);
      expect(card.textContent).toContain(
        ["ハートのガーランド", "大きなリボン", "舞い散る花びら"][i],
      );
      expect(card.textContent).toContain("★ は、その案の一番の主役です");
    }
  });

  it("成功のあとに、もう一度作ると、新しい 3 案で置き換わる", async () => {
    const second = plans.map((p, i) => ({ ...p, conceptName: `新しい案 ${i}` }));
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ plans }))
        .mockResolvedValueOnce(Response.json({ plans: second })),
    );
    setup();
    fillTheme();
    selectFeatured();
    fireEvent.click(generateButton());
    await flush();
    fireEvent.click(generateButton());
    await flush();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByText("新しい案 0")).toBeTruthy();
    expect(screen.queryByText(plans[0].conceptName)).toBeNull();
  });
});
