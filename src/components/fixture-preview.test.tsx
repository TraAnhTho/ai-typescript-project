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
      expect(g!.querySelector("svg, image[data-product-photo]")).not.toBeNull();
    }
    expect(container.querySelector('g[data-zone="wall"]')!.hasAttribute("data-tier")).toBe(false);
    expect(groupAt(container, "tier", 3, 2)?.querySelector("image")?.getAttribute("href")).toBe(
      "/preview-assets/products/rabbit-white.webp",
    );
    const tinted = groupAt(container, "tier", 2, 1)?.querySelector("image");
    expect(tinted?.getAttribute("data-product-tint")).toBeTruthy();
    expect(tinted?.getAttribute("filter")).toMatch(/^url\(#tint/);
    expect(groupAt(container, "wall", 1)?.querySelector("svg")).not.toBeNull();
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

  it("既存の飾りは商品の区画を使わず、区画のイラストより先に描く", () => {
    const { container } = setup("shelf", {
      decorations: ["shelf_liner", "flowers", "string_lights"],
      colors: ["pink", "cream"],
    });
    const decorations = [...container.querySelectorAll("[data-decoration]")];
    expect(decorations.map((element) => element.getAttribute("data-decoration"))).toEqual([
      "shelf_liner",
      "flowers",
      "string_lights",
    ]);
    expect(container.querySelector("g[data-zone] [data-decoration]")).toBeNull();
    const firstItem = container.querySelector("g[data-zone]")!;
    for (const decoration of decorations) {
      expect(
        decoration.compareDocumentPosition(firstItem) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("同じしき物のキーでも案ごとに模様が変わり、プレビューごとに id が異なる", () => {
    const table = setup("table", { decorations: ["table_runner"], sceneIndex: 1 }).container;
    const shelf = setup("shelf", { decorations: ["shelf_liner"], sceneIndex: 2 }).container;
    expect(
      table.querySelector('[data-decoration="table_runner"] > rect')?.getAttribute("height"),
    ).toBe("8");
    expect(
      shelf.querySelector('[data-decoration="shelf_liner"] > rect')?.getAttribute("height"),
    ).toBe("6");
    const tablePattern = table.querySelector('[data-decoration="table_runner"] pattern')!;
    const shelfPattern = shelf.querySelector('[data-decoration="shelf_liner"] pattern')!;
    expect(tablePattern.id).not.toBe(shelfPattern.id);
    expect(tablePattern.querySelector("g rect")).not.toBeNull();
    expect(shelfPattern.querySelector("g circle")).not.toBeNull();
  });

  it("バレンタインの背景飾りが、案ごとに変わる（ハートのガーランド・リボン・花びら）", () => {
    const names = ["heart-garland", "ribbon-bow", "petals"];
    for (const [sceneIndex, name] of names.entries()) {
      const { container, unmount } = setup("shelf", { valentine: true, sceneIndex, tiers: 3 });
      const decor = container.querySelector("[data-seasonal-decor]");
      expect(decor?.getAttribute("data-seasonal-decor")).toBe(name);
      expect(decor?.getAttribute("aria-hidden")).toBe("true");
      // 商品の区画（data-zone）にも、飾り（data-decoration）にも数えない
      expect(decor?.querySelector("[data-zone], [data-decoration]")).toBeNull();
      expect(container.querySelectorAll("[data-seasonal-decor]")).toHaveLength(1);
      expect(container.querySelectorAll("g[data-zone]")).toHaveLength(5);
      unmount();
    }
  });

  it("バレンタインの背景飾りは、商品のイラストより先に描く（商品をかくさない）", () => {
    const { container } = setup("shelf", { valentine: true, sceneIndex: 0 });
    const svg = container.querySelector("svg[role=img]")!;
    const children = [...svg.children];
    const decor = children.findIndex((el) => el.hasAttribute("data-seasonal-decor"));
    const firstItem = children.findIndex((el) => el.hasAttribute("data-zone"));
    expect(decor).toBeGreaterThanOrEqual(0);
    expect(decor).toBeLessThan(firstItem);
    // 飾りは、棚の区画の外（上と左右、床のふち）。ビューボックスは、縁の分だけ広がる
    expect(svg.getAttribute("viewBox")).toMatch(/^-48 -34 416 /);
  });

  it("バレンタインは、広い棚の壁が空いているとき、壁にハートの飾りを描く。クリスマスとは混ざらない", () => {
    const empty = setup("shelf", { tiers: 3, valentine: true, items: [] });
    expect(empty.container.querySelector("[data-seasonal-wall]")).not.toBeNull();
    expect(empty.container.querySelector("[data-seasonal-decor]")).not.toBeNull();
    empty.unmount();

    const occupied = setup("shelf", { tiers: 3, valentine: true });
    expect(occupied.container.querySelector("[data-seasonal-wall]")).toBeNull();
    occupied.unmount();

    const both = setup("shelf", { christmas: true, valentine: true, sceneIndex: 0 });
    expect(
      both.container.querySelector("[data-seasonal-decor]")!.getAttribute("data-seasonal-decor"),
    ).toBe("tree-and-plaid");
    both.unmount();

    const plain = setup("shelf");
    expect(plain.container.querySelector("[data-seasonal-decor]")).toBeNull();
    expect(plain.container.querySelector("svg")!.getAttribute("viewBox")).toMatch(/^0 0 320 /);
  });

  it("選んだ主役の商品に、やわらかい光を付ける。一番の主役には、★ も付ける。ほかの商品には付けない", () => {
    const { container } = setup("shelf", { featuredIds: [1, 2], mainProductId: 2 });
    const featured = [...container.querySelectorAll("g[data-featured]")];
    expect(featured.map((g) => g.getAttribute("data-product-id")).sort()).toEqual([
      "1",
      "1",
      "2",
      "2",
    ]);
    expect(container.querySelectorAll("g[data-main]")).toHaveLength(2);
    for (const g of container.querySelectorAll("g[data-main]")) {
      expect(g.getAttribute("data-product-id")).toBe("2");
      expect(g.querySelectorAll("path[fill='#E8A92A']")).toHaveLength(1);
    }
    const card = container.querySelector('g[data-product-id="3"]')!;
    expect(card.hasAttribute("data-featured")).toBe(false);
    expect(card.querySelector("ellipse[fill='#FFD97A']")).toBeNull();

    // 光と ★ は、商品のイラストより先か、イラストの上の余白。区画の数は変わらない
    expect(container.querySelectorAll("g[data-zone]")).toHaveLength(5);
    for (const g of featured) {
      const kids = [...g.children].map((el) => el.tagName.toLowerCase());
      expect(kids.indexOf("ellipse")).toBeLessThan(
        kids.findIndex((tag) => tag === "g" || tag === "image"),
      );
    }
  });

  it("主役を指定しないときは、光も ★ も出ない", () => {
    const { container } = setup("shelf");
    expect(container.querySelector("[data-featured], [data-main]")).toBeNull();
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

describe("FixturePreview の小さな置き物", () => {
  const props = ["lamp", "plant", "frame", "basket", "ribbon"] as const;

  it("ランプ・植物・写真立て・かご・リボンは、商品のない空き区画に 1 つずつ出る", () => {
    const { container } = setup("shelf", { decorations: [...props] });
    for (const key of props) {
      expect(container.querySelectorAll(`[data-decoration="${key}"]`), key).toHaveLength(1);
    }
  });

  it("置き物は、商品を置いた区画の位置には重ならない", () => {
    const { container } = setup("shelf", { decorations: [...props] });
    const spots = [...container.querySelectorAll("g[data-zone='tier']")].map((g) => {
      const t = g.closest("g[data-zone]")!;
      return `${t.getAttribute("data-tier")}:${t.getAttribute("data-slot")}`;
    });
    expect(spots.length).toBeGreaterThan(0);
    const xs = [
      ...container.querySelectorAll("g[data-zone='tier'] image, g[data-zone='tier'] svg"),
    ];
    expect(xs.length).toBeGreaterThan(0);
    const centers = (selector: string) =>
      [...container.querySelectorAll(selector)].map((g) => g.getAttribute("transform"));
    const transforms = centers(props.map((k) => `[data-decoration="${k}"]`).join(","));
    expect(new Set(transforms).size).toBe(transforms.length);
  });

  it("空き区画がなければ、置き物は出ない。商品の数にも、飾りの数にも、きちんと数える", () => {
    const { container } = setup("shelf", { decorations: ["flowers", "lamp"] });
    expect(container.querySelectorAll("g[data-zone]")).toHaveLength(5);
    expect(container.querySelectorAll("[data-decoration]")).toHaveLength(2);
  });
});

describe("FixturePreview の空気感（写真のように見せる）", () => {
  it("光・まわりの影・こまかい粒の層が、いちばん上に重なる。読み上げには出ない", () => {
    for (const kind of ["shelf", "table", "window"]) {
      const { container, unmount } = setup(kind);
      const svg = container.querySelector("svg[role=img]")!;
      const layer = svg.lastElementChild!;
      expect(layer.hasAttribute("data-atmosphere"), kind).toBe(true);
      expect(layer.getAttribute("aria-hidden")).toBe("true");
      expect(layer.querySelectorAll("rect")).toHaveLength(3);
      expect(layer.querySelector("feTurbulence")).not.toBeNull();
      unmount();
    }
  });

  it("主役のまわりの光は、ふちがぼやける（広がるグラデーション）", () => {
    const { container } = setup("shelf", { featuredIds: [1], mainProductId: 1 });
    const glow = container.querySelector("g[data-featured] ellipse")!;
    expect(glow.getAttribute("fill")).toMatch(/^url\(#.+-glow\)$/);
  });
});
