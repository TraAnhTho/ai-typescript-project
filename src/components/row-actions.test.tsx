// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RowActions } from "./row-actions";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  router.refresh.mockReset();
  // jsdom には <dialog> の showModal がない
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const product = {
  id: 7,
  name: "ローズのせっけん",
  kind: "bath_soap",
  color: "pink",
  season: "winter",
  note: null,
  illustrationNo: 2,
  createdAt: new Date("2026-11-23T05:30:00Z"),
};
const fixture = {
  id: 5,
  name: "入口の棚",
  kind: "shelf",
  tiers: 3,
  slotsPerTier: 4,
  wallSlots: 2,
  floorSlots: 1,
  note: null,
  createdAt: new Date("2026-11-23T05:30:00Z"),
};

describe("RowActions（商品）", () => {
  it("「編集」で、登録と同じフォームが今の値つきで開き、保存すると PATCH して読み直す", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<RowActions target="product" item={product} />);

    fireEvent.click(screen.getByRole("button", { name: "ローズのせっけんを編集" }));
    expect((screen.getByLabelText(/商品名/) as HTMLInputElement).value).toBe("ローズのせっけん");
    expect((screen.getByLabelText(/メモ/) as HTMLTextAreaElement).value).toBe("");

    fireEvent.change(screen.getByLabelText(/商品名/), { target: { value: "直した" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/products/7");
    expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    expect(screen.queryByLabelText(/商品名/)).toBeNull();
  });

  it("削除: 「いいえ」では何も送らず、「はい」で DELETE して読み直す", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<RowActions target="product" item={product} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    expect(screen.getByText("削除しますか？")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "いいえ" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/products/7");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
  });
});

describe("RowActions（陳列場所）", () => {
  it("「編集」で、同じ陳列場所のフォームが今の値つきで開く", () => {
    vi.stubGlobal("fetch", vi.fn());
    render(<RowActions target="fixture" item={fixture} />);
    fireEvent.click(screen.getByRole("button", { name: "入口の棚を編集" }));
    expect((screen.getByLabelText(/^名前/) as HTMLInputElement).value).toBe("入口の棚");
    expect((screen.getByLabelText(/^段の数/) as HTMLSelectElement).value).toBe("3");
  });

  it("使われているときの削除（409）は、理由が赤い文字で出て、読み直さない", async () => {
    const reason = "この陳列場所は、保存した陳列計画で使われているので、削除できません。";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: reason }, { status: 409 })),
    );
    render(<RowActions target="fixture" item={fixture} />);

    fireEvent.click(screen.getByRole("button", { name: "削除する" }));
    fireEvent.click(screen.getByRole("button", { name: "はい" }));

    expect(await screen.findByText(reason)).toBeTruthy();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
