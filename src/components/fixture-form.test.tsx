// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixtureForm } from "./fixture-form";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  const onSaved = vi.fn();
  render(<FixtureForm onSaved={onSaved} onCancel={vi.fn()} />);
  return { onSaved };
}

const select = (label: RegExp | string) => screen.getByLabelText(label) as HTMLSelectElement;
const optionValues = (el: HTMLSelectElement) => Array.from(el.options).map((o) => o.value);

describe("FixtureForm", () => {
  it("棚: 段は 1〜5、区画は 1〜6、壁と床は 0〜4", () => {
    setup();
    expect(optionValues(select(/段の数/))).toEqual(["1", "2", "3", "4", "5"]);
    expect(optionValues(select(/1 段の区画の数/))).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(optionValues(select(/壁の区画の数/))).toEqual(["0", "1", "2", "3", "4"]);
    expect(optionValues(select(/床の区画の数/))).toEqual(["0", "1", "2", "3", "4"]);
    expect(select(/壁の区画の数/).value).toBe("0");
  });

  it("テーブルにすると、段の数は 1 のまま変えられず、区画は 8 まで", () => {
    setup();
    fireEvent.change(select(/種類/), { target: { value: "table" } });
    expect(select(/段の数/).value).toBe("1");
    expect(select(/段の数/).disabled).toBe(true);
    expect(screen.getByText("テーブルの段の数は 1 のままです。")).toBeTruthy();
    expect(optionValues(select(/1 段の区画の数/))).toHaveLength(8);
  });

  it("種類を変えると、値が新しい範囲に入る", () => {
    setup();
    fireEvent.change(select(/段の数/), { target: { value: "5" } });
    fireEvent.change(select(/種類/), { target: { value: "window" } });
    expect(optionValues(select(/段の数/))).toEqual(["1", "2"]);
    expect(select(/段の数/).value).toBe("2");
    fireEvent.change(select(/種類/), { target: { value: "table" } });
    expect(select(/段の数/).value).toBe("1");
    fireEvent.change(select(/1 段の区画の数/), { target: { value: "8" } });
    fireEvent.change(select(/種類/), { target: { value: "shelf" } });
    expect(select(/1 段の区画の数/).value).toBe("6");
  });

  it("名前が空だと理由が出て、API は呼ばれない", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setup();
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("名前を入れてください")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("保存すると、数を数字で送り、成功すると onSaved が呼ばれる", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const { onSaved } = setup();
    fireEvent.change(screen.getByLabelText(/名前/), { target: { value: "入口の棚" } });
    fireEvent.change(select(/壁の区画の数/), { target: { value: "2" } });
    fireEvent.change(select(/床の区画の数/), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: "入口の棚",
      kind: "shelf",
      tiers: 3,
      slotsPerTier: 4,
      wallSlots: 2,
      floorSlots: 2,
      note: null,
    });
  });

  it("上限の 409 は赤い文字で出る", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "陳列場所は 20 件まで登録できます。" }, { status: 409 }),
        ),
    );
    setup();
    fireEvent.change(screen.getByLabelText(/名前/), { target: { value: "入口の棚" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    expect(await screen.findByText("陳列場所は 20 件まで登録できます。")).toBeTruthy();
  });
});

describe("FixtureForm（編集）", () => {
  const initial = {
    name: "入口の棚",
    kind: "shelf",
    tiers: 3,
    slotsPerTier: 4,
    wallSlots: 2,
    floorSlots: 1,
    note: "入口のすぐ右",
  };

  it("今の値が入っていて、保存すると PATCH で送る", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onSaved = vi.fn();
    render(<FixtureForm id={5} initial={initial} onSaved={onSaved} onCancel={vi.fn()} />);

    expect((screen.getByLabelText(/^名前/) as HTMLInputElement).value).toBe("入口の棚");
    expect((screen.getByLabelText(/^段の数/) as HTMLSelectElement).value).toBe("3");
    expect((screen.getByLabelText(/^壁の区画の数/) as HTMLSelectElement).value).toBe("2");

    fireEvent.change(screen.getByLabelText(/^1 段の区画の数/), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/fixtures/5");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({ ...initial, slotsPerTier: 5 });
  });

  it("使われているための 409 は、赤い文字で出て、窓は閉じない", async () => {
    const reason = "この陳列場所は、保存した陳列計画で使われているので、種類を変えられません。";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: reason }, { status: 409 })),
    );
    const onSaved = vi.fn();
    render(<FixtureForm id={5} initial={initial} onSaved={onSaved} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/種類/), { target: { value: "window" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText(reason)).toBeTruthy();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
