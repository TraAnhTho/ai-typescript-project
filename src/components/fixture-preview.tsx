import { useId } from "react";
import { ProductIllustration } from "@/components/product-illustration";
import { COLORS, type ColorKey, type DecorationKey } from "@/lib/catalog";
import type { Placement } from "@/lib/plan";
import { buildLayout, spotFor, type Fixtureish, type Layout } from "@/lib/preview-layout";

// 陳列場所に商品のイラストを置いた、2D のプレビュー（参考表示）。
// 陳列計画の作成、あとの詳細・一覧の小さなプレビューで、同じ部品を使う。
// 段は 1 枚の長い棚板。区画は位置のデータだけで、仕切りや枠は描かない。1 つの区画には 1 つの商品だけ。
// 置かれた商品は <g data-zone data-tier data-slot> で、<title> に商品名が入る。空の区画は何も描かない。

export type PreviewProduct = {
  id: number;
  name: string;
  kind: string;
  color: string;
  illustrationNo: number;
};

export type PreviewItem = PreviewProduct & {
  zone: string;
  tier?: number | null;
  slot: number;
};

// 置き場所の一覧を、商品の情報と合わせる。商品が見つからない置き場所は、空として省く。
export function toPreviewItems(
  placements: readonly Placement[],
  products: readonly PreviewProduct[],
): PreviewItem[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return placements.flatMap((placement) => {
    const product = byId.get(placement.productId);
    return product
      ? [{ ...product, zone: placement.zone, tier: placement.tier, slot: placement.slot }]
      : [];
  });
}

const r = (n: number) => Math.round(n * 10) / 10;

function Background({
  layout,
  palette,
  sceneIndex,
  christmas,
}: {
  layout: Layout;
  palette: readonly ColorKey[];
  sceneIndex: number;
  christmas: boolean;
}) {
  const { width, height, block, floor, legs, kind } = layout;
  const gradient = useId();
  const [first = "#EECDBD", second = first] = palette.map((color) => COLORS[color].hex);
  const margin = christmas ? 48 : 0;
  const top = christmas ? -34 : 0;
  const wall = { x: -margin, y: top, width: width + 2 * margin, height: floor.lineY - top };
  const paper = christmas ? ["#F4DDD0", "#CAD7C1", "#F0E9DD"][sceneIndex] : "#FFF7E9";
  const stripes = Array.from(
    { length: Math.ceil(wall.width / 32) },
    (_, i) => wall.x + i * 32 + 16,
  );
  return (
    <>
      <defs>
        <linearGradient id={gradient} x1="0%" y1="0%" x2="100%" y2="85%">
          <stop stopColor={sceneIndex === 1 ? second : first} />
          <stop offset="1" stopColor={sceneIndex === 1 ? first : second} />
        </linearGradient>
      </defs>
      <g data-backdrop={["wallpaper", "wood-panel", "arched-wall"][sceneIndex]}>
        <rect {...wall} fill={paper} />
        <rect {...wall} fill={`url(#${gradient})`} opacity={sceneIndex === 1 ? "0.32" : "0.22"} />
        {sceneIndex === 0 &&
          stripes.map((x) => (
            <rect
              key={x}
              x={x}
              y={top}
              width="16"
              height={wall.height}
              fill={first}
              opacity="0.07"
            />
          ))}
        {sceneIndex === 1 && (
          <path
            d={stripes.map((x) => `M${x} ${top}V${floor.lineY}`).join(" ")}
            fill="none"
            stroke={first}
            strokeWidth="1.6"
            opacity="0.14"
          />
        )}
        {sceneIndex === 2 && (
          <path
            d={`M30 ${floor.lineY}V${top + 84} Q30 ${top + 12} 160 ${top + 12} Q290 ${top + 12} 290 ${top + 84} V${floor.lineY}Z`}
            fill="#FFF9ED"
            fillOpacity="0.52"
            stroke={second}
            strokeOpacity="0.38"
            strokeWidth="2"
          />
        )}
      </g>
      <rect
        x={wall.x}
        y={floor.lineY}
        width={wall.width}
        height={height - floor.lineY}
        fill={christmas && sceneIndex === 1 ? "#A58160" : "#DAB98E"}
      />
      <path
        d={`M${wall.x} ${r(floor.lineY + 10)} H${width + margin} M${wall.x} ${r(floor.lineY + 22)} H${width + margin}`}
        className="stroke-amber-400/40"
        strokeWidth="1"
      />
      <rect
        x={wall.x}
        y={r(floor.lineY - 5)}
        width={wall.width}
        height="5"
        fill={second}
        opacity="0.3"
      />

      {kind === "shelf" && (
        <>
          <rect
            x="12"
            y={block.top}
            width={width - 24}
            height={block.bottom - block.top}
            fill={second}
            opacity="0.11"
          />
          <rect
            x="4"
            y={block.top - 4}
            width="312"
            height="5"
            rx="1.5"
            className="fill-amber-800"
          />
          <rect
            x="4"
            y={block.top}
            width="8"
            height={block.bottom - block.top}
            className="fill-amber-700"
          />
          <rect
            x="308"
            y={block.top}
            width="8"
            height={block.bottom - block.top}
            className="fill-amber-700"
          />
        </>
      )}

      {kind === "window" && (
        <>
          <rect
            x="10"
            y={block.top - 4}
            width="300"
            height={block.bottom - block.top + 4}
            rx="3"
            className="fill-card stroke-line"
            strokeWidth="3"
          />
          <rect
            x="16"
            y={block.top + 2}
            width="288"
            height={block.bottom - block.top - 2}
            className="fill-sky-100"
          />
          <circle cx="248" cy={block.top + 22} r="15" className="fill-amber-100" />
          <circle cx="248" cy={block.top + 22} r="9" className="fill-yellow-50" />
          <rect
            x="16"
            y={block.top + 2}
            width="20"
            height={block.bottom - block.top - 2}
            fill={second}
            opacity="0.34"
          />
          <rect
            x="284"
            y={block.top + 2}
            width="20"
            height={block.bottom - block.top - 2}
            fill={second}
            opacity="0.34"
          />
        </>
      )}

      {kind === "table" && legs && (
        <>
          {legs.xs.map((x) => (
            <rect
              key={x}
              x={x - 3.5}
              y={legs.top}
              width="7"
              height={legs.bottom - legs.top}
              rx="1.5"
              className="fill-amber-800"
            />
          ))}
          <rect x="26" y={legs.top} width="268" height="6" className="fill-amber-800/80" />
        </>
      )}

      {layout.tiers.map((tier, i) => {
        const last = i === layout.tiers.length - 1;
        if (kind === "window" && !last) {
          return (
            <rect
              key={i}
              x="16"
              y={tier.boardTop + 3}
              width="288"
              height="4"
              className="fill-sky-200 stroke-sky-300"
              strokeWidth="0.8"
            />
          );
        }
        const [x0, x1] = kind === "shelf" ? [4, 316] : kind === "window" ? [6, 314] : [10, 310];
        return (
          <g key={i}>
            <rect
              x={x0}
              y={tier.boardTop}
              width={x1 - x0}
              height="7"
              rx="1"
              className="fill-amber-700"
            />
            <rect
              x={x0}
              y={tier.boardTop}
              width={x1 - x0}
              height="1.8"
              className="fill-amber-500"
            />
          </g>
        );
      })}

      {layout.wall && (
        <rect
          x="14"
          y={layout.wall.railY}
          width="292"
          height="2.5"
          rx="1"
          className="fill-amber-800/70"
        />
      )}
    </>
  );
}

function ChristmasTree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cy="-1" rx="19" ry="3" fill="#513825" opacity="0.25" />
      <path d="M-8 -14H8L6 0H-6Z" fill="#AA7953" />
      <path
        d="M0 -91L-16 -62H-9L-21 -44H-12L-27 -19Q0 -8 27 -19L12 -44H21L9 -62H16Z"
        fill="#36563F"
        stroke="#324A38"
        strokeWidth="0.8"
      />
      <path
        d="M0 -85L-10 -64Q0 -58 10 -64 M-7 -58L-15 -44Q0 -36 13 -43 M-12 -39L-20 -23Q0 -13 18 -23"
        fill="none"
        stroke="#93A17A"
        strokeWidth="1.8"
      />
      <path d="M0 -99L2 -94L8 -94L4 -90L5 -84L0 -87L-5 -84L-4 -90L-8 -94L-2 -94Z" fill="#F0CC76" />
      {[
        [4, -67],
        [-7, -52],
        [10, -38],
        [-12, -29],
        [0, -21],
      ].map(([cx, cy], i) => (
        <circle key={cy} cx={cx} cy={cy} r="2.8" fill={i % 2 === 0 ? "#A85149" : "#F7DFA1"} />
      ))}
    </g>
  );
}

function ChristmasDecor({ layout, sceneIndex }: { layout: Layout; sceneIndex: number }) {
  const plaid = useId();
  const ground = layout.floor.bottom;
  switch (sceneIndex) {
    case 0:
      return (
        <g aria-hidden="true" data-seasonal-decor="tree-and-plaid">
          <defs>
            <pattern id={plaid} width="14" height="14" patternUnits="userSpaceOnUse">
              <rect width="14" height="14" fill="#A9534C" />
              <path d="M3 0V14 M0 3H14" stroke="#394F44" strokeWidth="5" opacity="0.55" />
              <path d="M8 0V14 M0 8H14" stroke="#F1D5A7" strokeWidth="1" opacity="0.8" />
            </pattern>
          </defs>
          <rect
            x="46"
            y={ground - 19}
            width="228"
            height="16"
            rx="3"
            fill={`url(#${plaid})`}
            stroke="#753B36"
          />
          <ChristmasTree x={-20} y={ground - 4} />
          <path d="M36 -25Q160 5 284 -25" fill="none" stroke="#4C6E51" strokeWidth="4" />
          {[64, 99, 135, 185, 221, 256].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={[-18, -13, -10, -10, -13, -18][i]}
              r="3.4"
              fill={i % 2 ? "#D8AB58" : "#B14D47"}
            />
          ))}
        </g>
      );
    case 1:
      return (
        <g aria-hidden="true" data-seasonal-decor="evergreens">
          <path d="M16 -29C85 -4 235 -4 304 -29" fill="none" stroke="#59714E" strokeWidth="3" />
          {[38, 69, 100, 130, 160, 190, 220, 251, 282].map((x) => (
            <g key={x} transform={`translate(${x} ${-14 - Math.abs(160 - x) / 12})`}>
              <path d="M-7 3Q-10 -6 -2 -5L0 3 M0 4Q3 -6 10 -4L6 3 M-3 4Q2 12 9 7" fill="#7F916A" />
              <circle cy="4" r="1.6" fill="#F4CF7F" />
            </g>
          ))}
          <ChristmasTree x={337} y={ground - 5} scale={0.6} />
          <ChristmasTree x={353} y={ground - 2} scale={0.5} />
        </g>
      );
    default:
      return (
        <g aria-hidden="true" data-seasonal-decor="snow-and-wreath">
          <circle cx="160" cy="-17" r="11" fill="none" stroke="#A78653" strokeWidth="5" />
          <circle cx="160" cy="-17" r="11" fill="none" stroke="#F5EBD3" strokeWidth="2" />
          <path d="M160 -6q-9 -8 -9 -2q0 5 9 3q9 2 9 -3q0 -6 -9 2Z" fill="#B99963" />
          {[
            [-25, 28],
            [-19, 70],
            [-23, 116],
            [47, -12],
            [103, -18],
            [218, -19],
            [273, -11],
            [343, 30],
            [337, 76],
            [351, 116],
          ].map(([x, y]) => (
            <path
              key={x}
              d="M-5 0H5 M-3 -4L3 4 M-3 4L3 -4"
              transform={`translate(${x} ${Math.min(y, layout.floor.lineY - 6)})`}
              stroke="#FDF9EC"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          ))}
          <path
            d={`M-37 ${ground - 13}Q30 ${ground - 2} 67 ${ground - 9} M248 ${ground - 9}Q306 ${ground - 1} 357 ${ground - 13}`}
            fill="none"
            stroke="#FAF1DE"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      );
  }
}

function ChristmasWall({ y, sceneIndex }: { y: number; sceneIndex: number }) {
  const [green, accent] = [
    ["#567252", "#B9504C"],
    ["#536D50", "#D6AF64"],
    ["#9D9B78", "#E5C88D"],
  ][sceneIndex];
  return (
    <g aria-hidden="true" data-seasonal-wall="" transform={`translate(160 ${y})`}>
      <path
        d="M-95 -13 Q-51 13 0 7 Q51 13 95 -13"
        fill="none"
        stroke={green}
        strokeWidth={sceneIndex === 2 ? 1.2 : 3}
      />
      {[-79, -55, -28, 0, 28, 55, 79].map((x) => (
        <g key={x} transform={`translate(${x} ${5 - (x * x) / 500})`}>
          {sceneIndex === 2 ? (
            <path
              d="M0 -6V7 M-5 -3L5 4 M-5 4L5 -3"
              stroke={accent}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          ) : (
            <>
              <path
                d="M-3 0q-10 -7 -9 -9q6 -1 10 7 M3 0q10 -7 9 -9q-6 -1 -10 7"
                fill={green}
                opacity="0.72"
              />
              <circle cy="3" r={x === 0 ? 4 : 2.5} fill={accent} />
            </>
          )}
        </g>
      ))}
    </g>
  );
}

function Decorations({
  layout,
  items,
  colors,
  decorations,
  mainProductId,
}: {
  layout: Layout;
  items: readonly PreviewItem[];
  colors: readonly ColorKey[];
  decorations: readonly DecorationKey[];
  mainProductId?: number;
}) {
  const standing = items.filter((item) => item.zone === "tier");
  const featured = standing.find((item) => item.id === mainProductId) ?? standing[0];
  const flowerTier = layout.tiers[(featured?.tier ?? 1) - 1] ?? layout.tiers[0];
  const row = standing.filter((item) => item.tier === (featured?.tier ?? 1));
  const left =
    row.reduce((sum, item) => sum + item.slot, 0) <=
    (row.length * (flowerTier.centers.length + 1)) / 2;
  const flowerX = left ? layout.width - 10 : 10;
  const [accent = "#CC8790", trim = "#F5D393", petal = accent] = colors.map(
    (color) => COLORS[color].hex,
  );
  const mat = layout.kind === "table" ? "table_runner" : "shelf_liner";

  return (
    <g aria-hidden="true">
      {decorations.includes(mat) && (
        <g data-decoration={mat}>
          {layout.tiers.map((tier, i) => {
            const slots = standing.filter((item) => item.tier === i + 1).map((item) => item.slot);
            if (slots.length === 0) return null;
            const start = tier.centers[Math.min(...slots) - 1] - tier.slotW * 0.46;
            const end = tier.centers[Math.max(...slots) - 1] + tier.slotW * 0.46;
            return (
              <rect
                key={i}
                x={start}
                y={tier.baseY - 2}
                width={end - start}
                height={mat === "table_runner" ? 8 : 4}
                fill={trim}
                stroke={accent}
                strokeWidth="0.6"
                rx="1.5"
              />
            );
          })}
        </g>
      )}
      {decorations.includes("flowers") && (
        <g data-decoration="flowers" transform={`translate(${flowerX} ${flowerTier.baseY})`}>
          <path
            d="M0 -5L-2 -18 M0 -5L3 -14 M0 -5V-23"
            fill="none"
            stroke="#596B4E"
            strokeWidth="1.1"
          />
          <path d="M0 -10 q-7 -1 -5 -5 q4 0 5 5 M0 -12 q6 -1 5 -5 q-4 1 -5 5" fill="#738A64" />
          <ellipse cx="-2" cy="-18" rx="3.2" ry="2.5" fill={accent} />
          <ellipse cx="3" cy="-14" rx="2.5" ry="2" fill={petal} />
          <circle cy="-23" r="3.3" fill={petal} />
          <path d="M-4.5 -7H4.5L3 0H-3Z" fill="#B47457" />
        </g>
      )}
      {decorations.includes("string_lights") && (
        <g data-decoration="string_lights">
          <path
            d="M15 3 Q51 11 87 3 Q123 11 159 3 Q195 11 231 3 Q267 11 305 3"
            fill="none"
            stroke="#8C785F"
            strokeWidth="0.9"
          />
          {[32, 51, 70, 104, 123, 142, 176, 195, 214, 248, 267, 286].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={i % 3 === 1 ? 8 : 6.8}
              r="1.65"
              fill="#FFE7A1"
              stroke="#9C7742"
              strokeWidth="0.45"
            />
          ))}
        </g>
      )}
    </g>
  );
}

export function FixturePreview({
  kind,
  tiers,
  slotsPerTier,
  wallSlots,
  floorSlots,
  items,
  colors = [],
  decorations = [],
  sceneIndex = 0,
  christmas = false,
  mainProductId,
  label = "陳列のプレビュー（参考表示）",
  className = "",
}: Fixtureish & {
  items: readonly PreviewItem[];
  colors?: readonly ColorKey[];
  decorations?: readonly DecorationKey[];
  sceneIndex?: number;
  christmas?: boolean;
  mainProductId?: number;
  label?: string;
  className?: string;
}) {
  const layout = buildLayout({ kind, tiers, slotsPerTier, wallSlots, floorSlots });
  const variant = sceneIndex === 1 || sceneIndex === 2 ? sceneIndex : 0;
  const viewBox = christmas
    ? `-48 -34 ${layout.width + 96} ${r(layout.height + 34)}`
    : `0 0 ${layout.width} ${r(layout.height)}`;
  const placed = items.flatMap((item) => {
    const spot = spotFor(layout, item, item);
    return spot ? [{ item, spot }] : [];
  });

  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={label}
      data-kind={layout.kind}
      className={`block h-auto w-full text-ink ${className}`.trim()}
    >
      <Background layout={layout} palette={colors} sceneIndex={variant} christmas={christmas} />
      {christmas && <ChristmasDecor layout={layout} sceneIndex={variant} />}
      {christmas &&
        layout.kind === "shelf" &&
        layout.tiers.length >= 3 &&
        layout.wall &&
        !placed.some(({ item }) => item.zone === "wall") && (
          <ChristmasWall y={layout.wall.top + 32} sceneIndex={variant} />
        )}
      <Decorations
        layout={layout}
        items={placed.map(({ item }) => item)}
        colors={colors}
        decorations={decorations}
        mainProductId={mainProductId}
      />
      {placed.map(({ item, spot }) => {
        const wall = item.zone === "wall";
        const railY = layout.wall?.railY ?? 0;
        return (
          <g
            key={`${item.zone}-${item.tier ?? 0}-${item.slot}`}
            data-zone={item.zone}
            data-tier={item.zone === "tier" ? item.tier : undefined}
            data-slot={item.slot}
            data-product-id={item.id}
          >
            <title>{item.name}</title>
            {wall ? (
              <path
                d={`M${r(spot.cx - spot.size * 0.25)} ${r(spot.y + spot.size * 0.1)} L${r(spot.cx)} ${r(railY + 1.2)} L${r(spot.cx + spot.size * 0.25)} ${r(spot.y + spot.size * 0.1)}`}
                fill="none"
                className="stroke-amber-800/60"
                strokeWidth="0.8"
              />
            ) : (
              <ellipse
                cx={r(spot.cx)}
                cy={r(spot.baseY)}
                rx={r(spot.size * 0.38)}
                ry="2.4"
                className="fill-ink/20"
              />
            )}
            <g transform={`translate(${r(spot.x)} ${r(spot.y)})`}>
              <ProductIllustration
                kind={item.kind}
                color={item.color}
                illustrationNo={item.illustrationNo}
                size={r(spot.size)}
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
