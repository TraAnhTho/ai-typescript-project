// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureMini } from "./fixture-mini";
import { ColorDot, ProductIllustration } from "./product-illustration";
import { COLOR_KEYS, FIXTURE_KIND_KEYS, PRODUCT_KIND_KEYS } from "@/lib/catalog";

afterEach(cleanup);

describe("ProductIllustration", () => {
  it("16 個のイラスト（8 種類 × 2）が、どれも絵を描く", () => {
    const shapes = new Set<string>();
    for (const kind of PRODUCT_KIND_KEYS) {
      for (const no of [1, 2]) {
        const { container, unmount } = render(
          <ProductIllustration kind={kind} color="red" illustrationNo={no} />,
        );
        const svg = container.querySelector("svg");
        expect(svg, `${kind} ${no}`).not.toBeNull();
        expect(svg!.querySelectorAll("path,rect,circle,ellipse").length).toBeGreaterThan(2);
        shapes.add(svg!.innerHTML);
        unmount();
      }
    }
    expect(shapes.size).toBe(16);
  });

  it("24 色すべてで、エラーなく描ける。色は商品の色で塗られる", () => {
    for (const color of COLOR_KEYS) {
      const { container, unmount } = render(
        <ProductIllustration kind="plush" color={color} illustrationNo={1} />,
      );
      expect(container.querySelector("svg")).not.toBeNull();
      unmount();
    }
    const { container } = render(
      <ProductIllustration kind="candle" color="red" illustrationNo={1} />,
    );
    expect(container.innerHTML.toLowerCase()).toContain("#d32f2f");
  });

  it("知らない種類は何も描かない。title があると画像として読める", () => {
    const none = render(<ProductIllustration kind="unknown" color="red" illustrationNo={1} />);
    expect(none.container.querySelector("svg")).toBeNull();
    none.unmount();
    const { getByRole } = render(
      <ProductIllustration kind="candle" color="red" illustrationNo={2} title="ろうそく" />,
    );
    expect(getByRole("img", { name: "ろうそく" })).toBeTruthy();
  });

  it("色の見本の丸と、陳列場所の小さな絵も描ける", () => {
    expect(render(<ColorDot color="gold" />).container.querySelector("circle")).not.toBeNull();
    for (const kind of FIXTURE_KIND_KEYS) {
      const { container, unmount } = render(
        <FixtureMini kind={kind} tiers={1} slotsPerTier={3} wallSlots={2} floorSlots={2} />,
      );
      // 点線の区画は、壁 2 + 床 2
      expect(container.querySelectorAll("rect[stroke-dasharray]")).toHaveLength(4);
      expect(container.querySelectorAll("rect:not([width])")).toHaveLength(0);
      expect(container.querySelectorAll("rect").length).toBeGreaterThan(5);
      unmount();
    }
  });
});
