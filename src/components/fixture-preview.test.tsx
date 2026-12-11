// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FixturePreview, toPreviewItems, type PreviewProduct } from "./fixture-preview";

afterEach(cleanup);

const products: PreviewProduct[] = [
  { id: 1, name: "ローズのキャンドル", kind: "candle", color: "red", illustrationNo: 1 },
  { id: 2, name: "白いうさぎ", kind: "plush", color: "white", illustrationNo: 2 },
  { id: 3, name: "メッセージカード", kind: "stationery", color: "gold", illustrationNo: 1 },
];

function setup(kind: string, extra: Partial<Parameters<typeof FixturePreview>[0]> = {}) {
  const items = toPreviewItems(
    [
      { productId: 1, zone: "tier", tier: 1, slot: 2 },
      { productId: 2, zone: "tier", tier: 2, slot: 3 },
      { productId: 3, zone: "wall", slot: 1 },
      { productId: 2, zone: "floor", slot: 2 },
      { productId: 1, zone: "tier", tier: 2, slot: 1 },
    ],
    products,
  );
  return render(
    <FixturePreview
      kind={kind}
      tiers={kind === "table" ? 1 : 2}
      slotsPerTier={4}
      wallSlots={2}
      floorSlots={2}
      items={items}
      {...extra}
    />,
  );
}

const groupAt = (c: HTMLElement, zone: string, slot: number, tier?: number) =>
  c.querySelector(
    `g[data-zone="${zone}"][data-slot="${slot}"]${tier ? `[data-tier="${tier}"]` : ""}`,
  );

describe("FixturePreview", () => {
  it("商品のイラストが、指定した壁・段・床の区画に出る。商品名が title に入る", () => {
    const { container } = setup("shelf");
    expect(container.querySelectorAll("g[data-zone]")).toHaveLength(5);

    const checks: [string, number, number | undefined, string][] = [
      ["tier", 2, 1, "ローズのキャンドル"],
      ["tier", 3, 2, "白いうさぎ"],
      ["wall", 1, undefined, "メッセージカード"],
      ["floor", 2, undefined, "白いうさぎ"],
      ["tier", 1, 2, "ローズのキャンドル"],
    ];
    for (const [zone, slot, tier, name] of checks) {
      // 段の指定（tier）は、段だけにある
      const g = groupAt(container, zone, slot, tier);
      expect(g, `${zone}/${tier}/${slot}`).not.toBeNull();
      expect(g!.querySelector("title")!.textContent).toBe(name);
      expect(g!.querySelector("svg")).not.toBeNull();
    }
    expect(container.querySelector('g[data-zone="wall"]')!.hasAttribute("data-tier")).toBe(false);
  });

  it("空の区画には何も出ない。範囲の外の置き場所も出ない", () => {
    const { container } = setup("shelf");
    expect(groupAt(container, "tier", 1, 1)).toBeNull();
    expect(groupAt(container, "tier", 4, 2)).toBeNull();
    expect(groupAt(container, "wall", 2)).toBeNull();
    expect(groupAt(container, "floor", 1)).toBeNull();

    const out = render(
      <FixturePreview
        kind="shelf"
        tiers={1}
        slotsPerTier={2}
        wallSlots={0}
        floorSlots={0}
        items={[
          { ...products[0], zone: "tier", tier: 1, slot: 3 },
          { ...products[0], zone: "wall", slot: 1 },
        ]}
      />,
    );
    expect(out.container.querySelectorAll("g[data-zone]")).toHaveLength(0);
  });

  it("1 つの区画に 1 つだけ。同じ商品は、別の区画に何回でも出る", () => {
    const { container } = setup("shelf");
    const names = [...container.querySelectorAll("g[data-zone] > title")].map((t) => t.textContent);
    expect(names.filter((n) => n === "白いうさぎ")).toHaveLength(2);
    expect(names.filter((n) => n === "ローズのキャンドル")).toHaveLength(2);
    // 区画の仕切りや枠は描かない（棚板だけ）
    expect(container.querySelectorAll("[stroke-dasharray]")).toHaveLength(0);
  });

  it("陳列場所の種類で、背景が変わる", () => {
    const html = (kind: string) => setup(kind).container.querySelector("svg")!.innerHTML;
    cleanup();
    const shelf = html("shelf");
    cleanup();
    const table = html("table");
    cleanup();
    const win = html("window");
    expect(new Set([shelf, table, win]).size).toBe(3);
    expect(win).toContain("fill-sky-100");
    expect(shelf).not.toContain("fill-sky-100");
    expect(table).not.toContain("fill-sky-100");
  });

  it("広い棚の壁が空いているときは、クリスマスの背景飾りを描く", () => {
    const empty = setup("shelf", { tiers: 3, christmas: true, items: [] });
    expect(empty.container.querySelector("[data-seasonal-wall]")).not.toBeNull();
    expect(empty.container.querySelector("[data-zone=wall]")).toBeNull();
    empty.unmount();

    const occupied = setup("shelf", { tiers: 3, christmas: true });
    expect(occupied.container.querySelector("[data-seasonal-wall]")).toBeNull();
    expect(occupied.container.querySelector("[data-zone=wall]")).not.toBeNull();
  });

  it("名前（label）で画像として読める。幅いっぱいに広がる", () => {
    const { getByRole } = setup("window", { label: "案 1 のプレビュー" });
    const svg = getByRole("img", { name: "案 1 のプレビュー" });
    expect(svg.getAttribute("viewBox")).toMatch(/^0 0 320 \d/);
    expect(svg.getAttribute("class")).toContain("w-full");
    expect(svg.getAttribute("style")).toBeNull();
  });

  it("壁・床の区画が 0 でも、段が 5 でも、テーブルが 8 区画でも描ける", () => {
    for (const shape of [
      { kind: "shelf", tiers: 5, slotsPerTier: 6, wallSlots: 0, floorSlots: 0 },
      { kind: "table", tiers: 1, slotsPerTier: 8, wallSlots: 4, floorSlots: 4 },
    ]) {
      const { container, unmount } = render(
        <FixturePreview
          {...shape}
          items={[{ ...products[1], zone: "tier", tier: 1, slot: shape.slotsPerTier }]}
        />,
      );
      expect(container.querySelectorAll("g[data-zone]")).toHaveLength(1);
      unmount();
    }
  });
});

describe("toPreviewItems", () => {
  it("商品が見つからない置き場所は、空として省く", () => {
    const items = toPreviewItems(
      [
        { productId: 1, zone: "wall", slot: 1 },
        { productId: 99, zone: "wall", slot: 2 },
      ],
      products,
    );
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe("ローズのキャンドル");
  });
});
