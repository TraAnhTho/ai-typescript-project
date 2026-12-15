// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../tests/fixtures/valentine";
import { mockGeneratePlans } from "@/lib/ai/mocks/generate-plans";
import { PlanGenerator } from "./plan-generator";
import { UnsavedGuardProvider } from "./unsaved-guard";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
}));

const products = VALENTINE_PRODUCTS;
const fixtures = [{ id: 7, ...VALENTINE_FIXTURE }];
const plans = mockGeneratePlans({
  theme: "バレンタイン",
  season: "winter",
  colorPreference: { mode: "auto" },
  fixture: VALENTINE_FIXTURE,
  products,
  featuredProductIds: [1, 5],
});

const MESSAGE = "保存していない案は消えます。移動しますか？";
const LIMIT = "陳列計画は 20 件まで保存できます。";

function setup() {
  return render(
    <UnsavedGuardProvider>
      <a href="/fixtures">別の画面</a>
      <PlanGenerator products={products} fixtures={fixtures} />
    </UnsavedGuardProvider>,
  );
}

// 3 案を作る（1 回目の fetch）。2 回目からの fetch は、テストごとに決める。
async function generate(saveResponse?: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string) =>
    url === "/api/plans/generate"
      ? Promise.resolve(Response.json({ plans }))
      : (saveResponse?.() ?? Promise.reject(new Error("unexpected"))),
  );
  vi.stubGlobal("fetch", fetchMock);
  setup();
  fireEvent.change(screen.getByLabelText(/テーマ/), { target: { value: "バレンタイン" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /ローズの香りキャンドル/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /ハートを持つくま/ }));
  fireEvent.click(screen.getByRole("button", { name: "AI で 3 案を作る" }));
  await screen.findAllByRole("tab");
  return fetchMock;
}

const choose = () => fireEvent.click(screen.getByRole("button", { name: "この案を選ぶ" }));
const saveButton = () => screen.getByRole("button", { name: /^保存/ }) as HTMLButtonElement;
const typeTitle = (value: string) =>
  fireEvent.change(screen.getByLabelText(/タイトル/), { target: { value } });

function beforeUnloadPrevented() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

const savedCalls = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url]) => url === "/api/plans");

beforeEach(() => {
  push.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PlanGenerator: 1 案を選んで保存する", () => {
  it("「この案を選ぶ」を押すと、右の詳細の中にタイトルとメモの欄と「保存」が開く", async () => {
    await generate();
    expect(screen.queryByLabelText(/タイトル/)).toBeNull();
    choose();
    const panel = screen.getByRole("tabpanel");
    expect(panel.contains(screen.getByLabelText(/タイトル/))).toBe(true);
    expect(panel.contains(screen.getByLabelText("メモ"))).toBe(true);
    expect(screen.getByText("0/50")).toBeTruthy();
    expect(within(panel).getByText("0/200")).toBeTruthy();
    expect(saveButton().className).toContain("bg-primary");
    expect(screen.queryByRole("button", { name: "この案を選ぶ" })).toBeNull();
  });

  it("タイトルが空・空白だけ・長すぎるとき、メモが長すぎるときは、赤い文字の理由が出て、送らない", async () => {
    const fetchMock = await generate();
    choose();

    fireEvent.click(saveButton());
    expect(screen.getByText("タイトルを入れてください")).toBeTruthy();
    typeTitle("   ");
    fireEvent.click(saveButton());
    expect(screen.getByText("タイトルを入れてください")).toBeTruthy();
    typeTitle("あ".repeat(51));
    fireEvent.click(saveButton());
    expect(screen.getByText("タイトルは 50 文字までです")).toBeTruthy();
    expect(screen.getByLabelText(/タイトル/).getAttribute("aria-invalid")).toBe("true");

    typeTitle("よいタイトル");
    fireEvent.change(screen.getByLabelText("メモ"), { target: { value: "あ".repeat(201) } });
    fireEvent.click(saveButton());
    expect(screen.getByText("メモは 200 文字までです")).toBeTruthy();

    expect(savedCalls(fetchMock)).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
  });

  it("保存で送るのは、選んだ 1 案だけ。何回押しても 1 回。成功すると詳細へ移る", async () => {
    let respond: (r: Response) => void = () => {};
    const fetchMock = await generate(() => new Promise<Response>((res) => (respond = res)));

    fireEvent.click(screen.getByRole("tab", { name: "案 2" }));
    choose();
    typeTitle("  2月の入口の棚  ");
    fireEvent.change(screen.getByLabelText("メモ"), { target: { value: " 店長に確認 " } });
    fireEvent.click(saveButton());
    fireEvent.click(saveButton());
    fireEvent.submit(saveButton().closest("form")!);

    await waitFor(() => expect(saveButton().disabled).toBe(true));
    expect(saveButton().textContent).toBe("保存中…");
    expect(savedCalls(fetchMock)).toHaveLength(1);

    const [, init] = savedCalls(fetchMock)[0];
    const sent = JSON.parse(init.body as string);
    expect(Object.keys(sent).sort()).toEqual(
      ["fixtureId", "note", "plan", "season", "theme", "title"].sort(),
    );
    expect(sent).toMatchObject({
      fixtureId: 7,
      theme: "バレンタイン",
      season: "all",
      title: "2月の入口の棚",
      note: "店長に確認",
    });
    // 選んだ案 2 だけ。ほかの案は入っていない
    expect(sent.plan).toEqual(JSON.parse(JSON.stringify(plans[1])));
    expect(JSON.stringify(sent)).not.toContain(plans[0].conceptName);
    expect(JSON.stringify(sent)).not.toContain(plans[2].conceptName);
    expect(push).not.toHaveBeenCalled();

    await act(async () => respond(Response.json({ plan: { id: 42 } }, { status: 201 })));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/plans/42");
  });

  it("メモが空のときは、note を送らない", async () => {
    const fetchMock = await generate(() =>
      Promise.resolve(Response.json({ plan: { id: 1 } }, { status: 201 })),
    );
    choose();
    typeTitle("タイトル");
    fireEvent.click(saveButton());
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect("note" in JSON.parse(savedCalls(fetchMock)[0][1].body as string)).toBe(false);
  });

  it("上限（409）のときは、赤い文字でサーバーの文が出て、移らず、もう一度押せる", async () => {
    await generate(() => Promise.resolve(Response.json({ error: LIMIT }, { status: 409 })));
    choose();
    typeTitle("タイトル");
    fireEvent.click(saveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(LIMIT);
    expect(push).not.toHaveBeenCalled();
    expect(saveButton().disabled).toBe(false);
    // まだ保存していないので、確認は働いたまま
    expect(beforeUnloadPrevented()).toBe(true);
  });

  it("サーバーが項目ごとの理由（400）を返したときは、その欄の下に出る", async () => {
    await generate(() =>
      Promise.resolve(
        Response.json(
          {
            error: "入力を確かめてください。",
            fieldErrors: { title: "タイトルは 50 文字までです" },
          },
          { status: 400 },
        ),
      ),
    );
    choose();
    typeTitle("タイトル");
    fireEvent.click(saveButton());
    expect(await screen.findByText("タイトルは 50 文字までです")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("通信できなかったときも、決まった文が出る（本当のエラーは出ない）", async () => {
    await generate(() => Promise.reject(new TypeError("mock-secret-detail")));
    choose();
    typeTitle("タイトル");
    fireEvent.click(saveButton());
    expect((await screen.findByRole("alert")).textContent).toBe(
      "通信できませんでした。もう一度お試しください。",
    );
    expect(screen.queryByText("mock-secret-detail")).toBeNull();
  });
});

describe("PlanGenerator: 保存していない案があるときの確認", () => {
  it("3 案がないときは、どちらの確認も出ない", () => {
    vi.stubGlobal("fetch", vi.fn());
    setup();
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("click", prevent);
    const click = fireEvent.click(screen.getByRole("link", { name: "別の画面" }));
    document.removeEventListener("click", prevent);
    expect(click).toBe(false); // 止めたのはこのテストの prevent だけ
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(beforeUnloadPrevented()).toBe(false);
  });

  it("3 案があって未保存のとき、アプリの中のリンクで確認が出る。「いいえ」でとどまり、「はい」で移る", async () => {
    await generate();
    fireEvent.click(screen.getByRole("link", { name: "別の画面" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain(MESSAGE);
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getAllByRole("tab")).toHaveLength(3);

    fireEvent.click(screen.getByRole("link", { name: "別の画面" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/fixtures");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("新しいタブで開く操作（Ctrl+クリック）や外のサイトへのリンクは止めない", async () => {
    await generate();
    const link = screen.getByRole("link", { name: "別の画面" });
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("click", prevent);
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    link.setAttribute("href", "https://example.com/");
    fireEvent.click(link);
    document.removeEventListener("click", prevent);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it("ブラウザの確認（beforeunload）は、3 案があって未保存のあいだだけ登録され、保存したあとは外れる", async () => {
    expect(beforeUnloadPrevented()).toBe(false);
    await generate(() => Promise.resolve(Response.json({ plan: { id: 5 } }, { status: 201 })));
    await waitFor(() => expect(beforeUnloadPrevented()).toBe(true));

    choose();
    typeTitle("タイトル");
    fireEvent.click(saveButton());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/plans/5"));

    await waitFor(() => expect(beforeUnloadPrevented()).toBe(false));
    // 保存したあとは、リンクを押しても確認は出ない
    const prevent = (event: Event) => event.preventDefault();
    document.addEventListener("click", prevent);
    fireEvent.click(screen.getByRole("link", { name: "別の画面" }));
    document.removeEventListener("click", prevent);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("作り直しに失敗して案が消えたあとは、確認が出ない", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ plans }))
      .mockResolvedValueOnce(Response.json({ error: "x" }, { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fireEvent.change(screen.getByLabelText(/テーマ/), { target: { value: "バレンタイン" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /ローズの香りキャンドル/ }));
    fireEvent.click(screen.getByRole("button", { name: "AI で 3 案を作る" }));
    await screen.findAllByRole("tab");
    await waitFor(() => expect(beforeUnloadPrevented()).toBe(true));

    fireEvent.click(screen.getByRole("button", { name: "AI で 3 案を作る" }));
    await screen.findByRole("button", { name: "もう一度作る" });
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    await waitFor(() => expect(beforeUnloadPrevented()).toBe(false));
  });
});
