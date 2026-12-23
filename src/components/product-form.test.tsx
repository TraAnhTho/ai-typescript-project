// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductForm } from "./product-form";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  const onSaved = vi.fn();
  const onCancel = vi.fn();
  render(<ProductForm onSaved={onSaved} onCancel={onCancel} />);
  return { onSaved, onCancel };
}

function fillValid() {
  fireEvent.change(screen.getByLabelText(/商品名/), { target: { value: "ローズのせっけん" } });
  fireEvent.change(screen.getByLabelText(/種類/), { target: { value: "bath_soap" } });
  fireEvent.click(screen.getByRole("radio", { name: "ピンク" }));
  fireEvent.click(screen.getByRole("radio", { name: "冬" }));
}

describe("ProductForm", () => {
  it("はじめは種類が選ばれておらず、色は 24 色、季節は 5 つ、文字数は 0 から始まる", () => {
    setup();
    expect((screen.getByLabelText(/種類/) as HTMLSelectElement).value).toBe("");
    expect(screen.getByRole("option", { name: "選んでください" })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(24 + 5);
    expect(screen.getByText("0/30")).toBeTruthy();
    expect(screen.getByText("0/200")).toBeTruthy();
    expect(screen.queryByTestId("kind-examples")).toBeNull();
  });

  it("種類を選ぶと、イラストの例が 2 つ出る", () => {
    setup();
    fireEvent.change(screen.getByLabelText(/種類/), { target: { value: "plush" } });
    const examples = screen.getByTestId("kind-examples");
    expect(examples.querySelectorAll("svg")).toHaveLength(2);
    expect(examples.textContent).toContain("くま");
    expect(examples.textContent).toContain("うさぎ");
  });

  it("空のまま保存すると、欄の下に理由が出て、API は呼ばれない", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { onSaved } = setup();

    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("商品名を入れてください")).toBeTruthy();
    expect(screen.getByText("種類を選んでください")).toBeTruthy();
    expect(screen.getByText("色を選んでください")).toBeTruthy();
    expect(screen.getByText("季節を選んでください")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("名前が 31 文字だと、理由が出る", async () => {
    setup();
    fillValid();
    fireEvent.change(screen.getByLabelText(/商品名/), { target: { value: "あ".repeat(31) } });
    expect(screen.getByText("31/30")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("商品名は 30 文字までです")).toBeTruthy();
  });

  it("保存が成功すると onSaved が呼ばれる", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const { onSaved } = setup();
    fillValid();

    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/products");
    expect(JSON.parse(init.body)).toEqual({
      name: "ローズのせっけん",
      kind: "bath_soap",
      color: "pink",
      season: "winter",
      note: null,
    });
  });

  it("上限の 409 は赤い文字で出て、入力は残る", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "商品は 50 件まで登録できます。" }, { status: 409 }),
        ),
    );
    const { onSaved } = setup();
    fillValid();

    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("商品は 50 件まで登録できます。")).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
    expect((screen.getByLabelText(/商品名/) as HTMLInputElement).value).toBe("ローズのせっけん");
    expect((screen.getByRole("button", { name: "保存" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("通信できないときも、決まった文を出す", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("network")));
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("通信できませんでした。もう一度お試しください。")).toBeTruthy();
  });

  it("保存している間は「保存中…」で、ボタンを押せない", async () => {
    let finish: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise<Response>((r) => (finish = r))));
    setup();
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    const busy = await screen.findByRole("button", { name: "保存中…" });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    finish(new Response("{}", { status: 201 }));
  });

  it("キャンセルで onCancel が呼ばれる", () => {
    const { onCancel } = setup();
    fireEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("ProductForm（編集）", () => {
  const initial = {
    name: "ローズのせっけん",
    kind: "bath_soap",
    color: "pink",
    season: "winter",
    note: "やさしい香り",
  };

  it("今の値が入っていて、保存すると PATCH で送る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSaved = vi.fn();
    render(<ProductForm id={7} initial={initial} onSaved={onSaved} onCancel={vi.fn()} />);

    expect((screen.getByLabelText(/商品名/) as HTMLInputElement).value).toBe("ローズのせっけん");
    expect((screen.getByLabelText(/種類/) as HTMLSelectElement).value).toBe("bath_soap");
    expect((screen.getByRole("radio", { name: "ピンク" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "冬" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(/メモ/) as HTMLTextAreaElement).value).toBe("やさしい香り");

    fireEvent.change(screen.getByLabelText(/商品名/), { target: { value: "直した名前" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/products/7");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({ ...initial, name: "直した名前" });
  });

  it("欄の理由（400）は欄の下に出て、保存されない", async () => {
    render(<ProductForm id={7} initial={initial} onSaved={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/商品名/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("商品名を入れてください")).toBeTruthy();
  });
});
