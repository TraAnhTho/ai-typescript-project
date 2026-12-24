// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VALENTINE_FIXTURE, VALENTINE_PRODUCTS } from "../../tests/fixtures/valentine";
import { mockGeneratePlans } from "@/lib/ai/mocks/generate-plans";
import type { GenerateInput } from "@/lib/plan";
import { buildLayout } from "@/lib/preview-layout";
import { FixturePreview, toPreviewItems } from "./fixture-preview";

afterEach(cleanup);

const fixtures = {
  shelf: VALENTINE_FIXTURE,
  table: {
    name: "テーブル",
    kind: "table",
    tiers: 1,
    slotsPerTier: 6,
    wallSlots: 0,
    floorSlots: 2,
  },
  window: { name: "窓際", kind: "window", tiers: 2, slotsPerTier: 4, wallSlots: 0, floorSlots: 0 },
} as const;

function plansFor(fixture: GenerateInput["fixture"]) {
  return mockGeneratePlans({
    theme: "バレンタイン",
    season: "winter",
    colorPreference: { mode: "auto" },
    fixture,
    products: VALENTINE_PRODUCTS,
    featuredProductIds: [1, 5],
  });
}

function renderPlan(fixture: GenerateInput["fixture"], index: number, plans = plansFor(fixture)) {
  const plan = plans[index];
  const items = toPreviewItems(plan.placements, VALENTINE_PRODUCTS);
  const view = render(
    <FixturePreview
      {...fixture}
      items={items}
      colors={plan.colors}
      decorations={plan.decorations}
      sceneIndex={index}
      valentine
      mainProductId={plan.mainProductId}
      featuredIds={[1, 5]}
    />,
  );
  return { ...view, plan, items };
}

type Box = { x: number; y: number; w: number; h: number };

function boxOf(group: Element): Box {
  const photo = group.querySelector("image[data-product-photo]");
  if (photo) {
    const [x, y, w, h] = ["x", "y", "width", "height"].map((key) =>
      Number(photo.getAttribute(key)),
    );
    return { x, y, w, h };
  }
  const wrapper = group.querySelector("g[transform^='translate']")!;
  const [x, y] = /translate\(([-\d.]+) ([-\d.]+)\)/
    .exec(wrapper.getAttribute("transform")!)!
    .slice(1)
    .map(Number);
  const size = Number(wrapper.querySelector("svg")!.getAttribute("width"));
  return { x, y, w: size, h: size };
}

describe("プレビューの確認（モックの 3 案 × 棚・テーブル・窓際）", () => {
  for (const [kind, fixture] of Object.entries(fixtures)) {
    for (const index of [0, 1, 2]) {
      it(`${kind} の案 ${index + 1}: 商品が壁・段・床の指定した位置に出て、空の区画には何も出ない`, () => {
        const { container, plan } = renderPlan(fixture, index);
        const layout = buildLayout(fixture);
        const groups = [...container.querySelectorAll("g[data-zone]")];
        expect(groups).toHaveLength(plan.placements.length);

        const boxes: Box[] = [];
        for (const placement of plan.placements) {
          const selector =
            `g[data-zone="${placement.zone}"][data-slot="${placement.slot}"]` +
            (placement.zone === "tier" ? `[data-tier="${placement.tier}"]` : "");
          const group = container.querySelector(selector);
          expect(group, JSON.stringify(placement)).not.toBeNull();
          expect(group!.getAttribute("data-product-id")).toBe(String(placement.productId));

          const strip =
            placement.zone === "wall"
              ? layout.wall!
              : placement.zone === "floor"
                ? layout.floor
                : layout.tiers[placement.tier! - 1];
          const box = boxOf(group!);
          // 横: 区画の幅の中、縦: 絵の底が、その段・壁・床の底の線の上にそろう
          expect(box.x).toBeGreaterThanOrEqual(
            strip.centers[placement.slot - 1] - strip.slotW / 2 - 0.1,
          );
          expect(box.x + box.w).toBeLessThanOrEqual(
            strip.centers[placement.slot - 1] + strip.slotW / 2 + 0.1,
          );
          expect(box.y + box.h).toBeGreaterThan(strip.baseY - 0.1);
          expect(box.y).toBeLessThan(strip.baseY);
          if (placement.zone === "wall")
            expect(box.y + box.h).toBeLessThan(layout.tiers[0].top + 1);
          if (placement.zone === "floor") {
            expect(box.y).toBeGreaterThan(layout.tiers[layout.tiers.length - 1].bottom - 12);
          }
          boxes.push(box);
        }

        // 区画の数だけ。同じ位置に 2 つ出ない。商品どうしが重ならない
        const keys = groups.map(
          (g) =>
            `${g.getAttribute("data-zone")}/${g.getAttribute("data-tier")}/${g.getAttribute("data-slot")}`,
        );
        expect(new Set(keys).size).toBe(keys.length);
        for (const [i, a] of boxes.entries()) {
          for (const b of boxes.slice(i + 1)) {
            const apart =
              a.x + a.w <= b.x + 0.1 ||
              b.x + b.w <= a.x + 0.1 ||
              a.y + a.h <= b.y + 0.1 ||
              b.y + b.h <= a.y + 0.1;
            expect(apart).toBe(true);
          }
        }
      });

      it(`${kind} の案 ${index + 1}: 飾りと背景の飾りは、商品より先に描かれ、商品の区画の中に入らない`, () => {
        const { container, plan } = renderPlan(fixture, index);
        const svg = container.querySelector("svg[role=img]")!;
        const children = [...svg.children];
        const firstItem = children.findIndex((el) => el.hasAttribute("data-zone"));
        expect(firstItem).toBeGreaterThan(0);
        const decor = children.findIndex((el) => el.hasAttribute("data-seasonal-decor"));
        expect(decor).toBeGreaterThanOrEqual(0);
        expect(decor).toBeLessThan(firstItem);
        const decorationsLayer = children.findIndex((el) => el.querySelector("[data-decoration]"));
        if (plan.decorations.length > 0) {
          expect(decorationsLayer).toBeGreaterThanOrEqual(0);
          expect(decorationsLayer).toBeLessThan(firstItem);
        }
        expect(
          container.querySelector(
            "g[data-zone] [data-decoration], g[data-zone] [data-seasonal-decor]",
          ),
        ).toBeNull();
        // 背景の飾りは、陳列場所の外側（上のふち・左右・床のふち）で、商品の区画の外
        const viewBox = svg.getAttribute("viewBox")!.split(" ").map(Number);
        expect(viewBox[0]).toBeLessThan(0);
        expect(viewBox[1]).toBeLessThan(0);
      });
    }
  }

  it("背景が、陳列場所の種類（棚・テーブル・窓際）で変わる", () => {
    const html = Object.values(fixtures).map((fixture) => {
      const { container, unmount } = renderPlan(fixture, 0);
      const out = container.querySelector("svg[role=img]")!.innerHTML;
      unmount();
      return out;
    });
    expect(new Set(html).size).toBe(3);
  });

  it("3 案の背景は、案ごとに変わる", () => {
    const backdrops = [0, 1, 2].map((index) => {
      const { container, unmount } = renderPlan(fixtures.shelf, index);
      const name = container.querySelector("[data-backdrop]")!.getAttribute("data-backdrop");
      unmount();
      return name;
    });
    expect(new Set(backdrops).size).toBe(3);
  });
});
