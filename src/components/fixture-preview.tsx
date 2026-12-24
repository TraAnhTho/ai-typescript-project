import { useId } from "react";
import { DecorProp } from "@/components/decor-props";
import { PreviewProductImage } from "@/components/preview-product-image";
import { COLORS, PROP_DECORATION_KEYS, type ColorKey, type DecorationKey } from "@/lib/catalog";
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
  valentine,
}: {
  layout: Layout;
  palette: readonly ColorKey[];
  sceneIndex: number;
  christmas: boolean;
  valentine: boolean;
}) {
  const { width, height, block, floor, legs, kind } = layout;
  const gradient = useId();
  const oak = `url(#${gradient}-oak)`;
  const oakGrain = `url(#${gradient}-grain)`;
  const shelfShade = `url(#${gradient}-shade)`;
  const [first = "#EECDBD", second = first] = palette.map((color) => COLORS[color].hex);
  const margin = christmas || valentine ? 48 : 0;
  const top = christmas || valentine ? -34 : 0;
  const wall = { x: -margin, y: top, width: width + 2 * margin, height: floor.lineY - top };
  const paper = christmas
    ? ["#F4DDD0", "#CAD7C1", "#F0E9DD"][sceneIndex]
    : valentine
      ? ["#FBE4E7", "#F9E9DE", "#F4E5F0"][sceneIndex]
      : "#FFF7E9";
  const stripes = Array.from(
    { length: Math.ceil(wall.width / 32) },
    (_, i) => wall.x + i * 32 + 16,
  );
  return (
    <>
      <defs>
        <linearGradient id={`${gradient}-oak`} x2="0%" y2="100%">
          <stop stopColor="#ffe4be" />
          <stop offset=".18" stopColor="#e8bd87" />
          <stop offset=".52" stopColor="#d29c66" />
          <stop offset="1" stopColor="#93603e" />
        </linearGradient>
        <linearGradient id={`${gradient}-inner`} x2="0%" y2="100%">
          <stop stopColor="#2a1608" stopOpacity=".24" />
          <stop offset=".4" stopColor="#2a1608" stopOpacity=".06" />
          <stop offset="1" stopColor="#2a1608" stopOpacity=".14" />
        </linearGradient>
        <linearGradient id={`${gradient}-side`} x2="100%" y2="0%">
          <stop stopColor="#2a1608" stopOpacity=".34" />
          <stop offset="1" stopColor="#2a1608" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${gradient}-floor`} x2="0%" y2="100%">
          <stop stopColor="#2a1608" stopOpacity=".05" />
          <stop offset="1" stopColor="#2a1608" stopOpacity=".32" />
        </linearGradient>
        <radialGradient id={`${gradient}-contact`}>
          <stop stopColor="#2a1608" stopOpacity=".5" />
          <stop offset=".6" stopColor="#2a1608" stopOpacity=".2" />
          <stop offset="1" stopColor="#2a1608" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gradient}-shade`} x2="0%" y2="100%">
          <stop stopColor="#533020" stopOpacity=".26" />
          <stop offset="1" stopColor="#533020" stopOpacity="0" />
        </linearGradient>
        <pattern id={`${gradient}-grain`} width="121" height="8" patternUnits="userSpaceOnUse">
          <path
            d="M0 2Q28 1 54 2T121 2M0 6Q28 4 54 6T121 6"
            fill="none"
            stroke="#704627"
            strokeWidth=".42"
            opacity=".29"
          />
          <path
            d="M7 3.7Q32 2 63 4T121 4"
            fill="none"
            stroke="#fff3dc"
            strokeWidth=".45"
            opacity=".46"
          />
        </pattern>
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
      <rect
        x={wall.x}
        y={floor.lineY}
        width={wall.width}
        height={height - floor.lineY}
        fill={`url(#${gradient}-floor)`}
      />
      <path
        d={Array.from(
          { length: Math.ceil(wall.width / 46) },
          (_, i) => `M${r(wall.x + i * 46 + (i % 2) * 14)} ${r(floor.lineY)}V${r(height)}`,
        ).join("")}
        fill="none"
        stroke="#5c3b1e"
        strokeWidth="0.5"
        opacity="0.22"
      />
      {(kind === "shelf" || kind === "table") && (
        <ellipse
          cx={width / 2}
          cy={r(kind === "table" && legs ? legs.bottom - 2 : block.bottom + 4)}
          rx={r((block.x1 - block.x0) / 2 + 10)}
          ry="9"
          fill={`url(#${gradient}-contact)`}
        />
      )}
      {kind === "shelf" && (
        <g data-shelf-material="oak">
          <rect
            x="4"
            y={block.top + 3}
            width="316"
            height={block.bottom - block.top + 3}
            fill="#63422e"
            opacity=".09"
            rx="4"
          />
          <rect
            x="12"
            y={block.top}
            width={width - 24}
            height={block.bottom - block.top}
            fill={second}
            opacity="0.11"
          />
          <rect
            x="12"
            y={block.top}
            width={width - 24}
            height={block.bottom - block.top}
            fill={`url(#${gradient}-inner)`}
          />
          <rect
            x="12"
            y={block.top}
            width="22"
            height={block.bottom - block.top}
            fill={`url(#${gradient}-side)`}
          />
          <rect
            x="286"
            y={block.top}
            width="22"
            height={block.bottom - block.top}
            fill={`url(#${gradient}-side)`}
            transform={`rotate(180 297 ${r((block.top + block.bottom) / 2)})`}
          />
          <rect x="4" y={block.top - 4} width="312" height="5" rx="1.5" fill={oak} />
          <rect x="4" y={block.top} width="8" height={block.bottom - block.top} fill={oak} />
          <rect x="308" y={block.top} width="8" height={block.bottom - block.top} fill={oak} />
        </g>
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
              fill={oak}
            />
          ))}
          <rect x="26" y={legs.top} width="268" height="6" fill={oak} />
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
              x={x0 + 4}
              y={tier.boardTop + 6}
              width={x1 - x0 - 8}
              height="10"
              fill={shelfShade}
            />
            <rect x={x0} y={tier.boardTop} width={x1 - x0} height="7" rx="1" fill={oak} />
            <rect x={x0} y={tier.boardTop} width={x1 - x0} height="7" rx="1" fill={oakGrain} />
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

const HEART =
  "M0 4C-7 -1 -6 -7 -2.5 -6.7C-1 -6.5 0 -5.5 0 -4.2C0 -5.5 1 -6.5 2.5 -6.7C6 -7 7 -1 0 4Z";
const PETAL = "M0 -5C4 -3 4 3 0 6C-4 3 -4 -3 0 -5Z";

function valentineInks(colors: readonly ColorKey[]) {
  const [main = "#D9667D", soft = "#F2A7B7", light = "#FFE3E8"] = colors.map(
    (color) => COLORS[color].hex,
  );
  return { main, soft, light };
}

function Heart({ x, y, scale = 1, fill }: { x: number; y: number; scale?: number; fill: string }) {
  return (
    <path
      d={HEART}
      transform={`translate(${r(x)} ${r(y)}) scale(${scale})`}
      fill={fill}
      stroke="#8F3A50"
      strokeOpacity="0.45"
      strokeWidth="0.7"
    />
  );
}

function Bow({
  x,
  y,
  scale = 1,
  fill,
  knot,
}: {
  x: number;
  y: number;
  scale?: number;
  fill: string;
  knot: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-2 2L-9 17L-4 14L-1 19Z M2 2L9 17L4 14L1 19Z" fill={fill} opacity="0.9" />
      <path
        d="M0 0C-6 -10 -20 -11 -19 -2C-18 6 -6 5 0 0Z M0 0C6 -10 20 -11 19 -2C18 6 6 5 0 0Z"
        fill={fill}
        stroke="#8F3A50"
        strokeOpacity="0.4"
        strokeWidth="0.7"
      />
      <ellipse rx="3.6" ry="3.2" fill={knot} />
    </g>
  );
}

// バレンタインの背景の飾り。商品の区画の外（上と左右、床のふち）に描く。商品のイラストより先に描くので、かくさない。
function ValentineDecor({
  layout,
  sceneIndex,
  colors,
}: {
  layout: Layout;
  sceneIndex: number;
  colors: readonly ColorKey[];
}) {
  const { main, soft, light } = valentineInks(colors);
  const ground = layout.floor.bottom;
  const fills = [main, soft, light];
  switch (sceneIndex) {
    case 0: {
      const point = (t: number) => ({
        x: (1 - t) ** 2 * -20 + 2 * (1 - t) * t * 160 + t ** 2 * 340,
        y: (1 - t) ** 2 * -26 + 2 * (1 - t) * t * 6 + t ** 2 * -26,
      });
      return (
        <g aria-hidden="true" data-seasonal-decor="heart-garland">
          <path d="M-20 -26Q160 6 340 -26" fill="none" stroke="#8C6B5A" strokeWidth="1.2" />
          {Array.from({ length: 9 }, (_, i) => {
            const { x, y } = point((i + 1) / 10);
            return <Heart key={i} x={x} y={y + 6} fill={fills[i % 3]} />;
          })}
          {[
            [-30, 24],
            [-22, 60],
            [-32, 96],
            [350, 30],
            [342, 66],
            [352, 102],
          ].map(([x, y], i) => (
            <Heart
              key={`${x}-${y}`}
              x={x}
              y={Math.min(y, layout.floor.lineY - 6)}
              scale={1.2}
              fill={fills[i % 3]}
            />
          ))}
        </g>
      );
    }
    case 1:
      return (
        <g aria-hidden="true" data-seasonal-decor="ribbon-bow">
          <rect x="-48" y="-26" width="416" height="8" fill={main} opacity="0.85" />
          <rect x="-48" y="-23" width="416" height="2" fill={light} opacity="0.7" />
          <Bow x={160} y={-22} fill={main} knot={soft} />
          <Bow x={-28} y={ground - 22} scale={0.8} fill={soft} knot={main} />
          <Bow x={348} y={ground - 22} scale={0.8} fill={soft} knot={main} />
        </g>
      );
    default:
      return (
        <g aria-hidden="true" data-seasonal-decor="petals">
          {[
            [-30, -20],
            [20, -26],
            [70, -14],
            [118, -28],
            [203, -24],
            [255, -14],
            [300, -26],
            [350, -18],
            [-35, 28],
            [-20, 64],
            [-34, 104],
            [345, 34],
            [354, 72],
            [338, 110],
            [-18, ground - 8],
            [-36, ground - 6],
            [338, ground - 8],
            [355, ground - 6],
          ].map(([x, y], i) => (
            <path
              key={`${x}-${y}`}
              d={PETAL}
              transform={`translate(${x} ${Math.min(y, layout.floor.lineY - 6)}) rotate(${((i * 47) % 180) - 60})`}
              fill={fills[i % 3]}
              stroke="#8F3A50"
              strokeOpacity="0.35"
              strokeWidth="0.6"
            />
          ))}
        </g>
      );
  }
}

function ValentineWall({ y, colors }: { y: number; colors: readonly ColorKey[] }) {
  const { main, soft, light } = valentineInks(colors);
  const fills = [main, soft, light];
  return (
    <g aria-hidden="true" data-seasonal-wall="" transform={`translate(160 ${y})`}>
      <path d="M-95 -13 Q-51 13 0 7 Q51 13 95 -13" fill="none" stroke="#8C6B5A" strokeWidth="1.2" />
      {[-79, -55, -28, 0, 28, 55, 79].map((x, i) => (
        <Heart key={x} x={x} y={8 - (x * x) / 500} fill={fills[i % 3]} />
      ))}
    </g>
  );
}

const CERAMIC = "#F3E7D3";
const CERAMIC_LINE = "#C9B79A";
const LEAF = "#738A64";
const STEM = "#596B4E";

function Tulip({ accent, petal }: { accent: string; petal: string }) {
  return (
    <g>
      <path
        d="M0 -7L-2.5 -16 M0 -7V-18 M0 -7L2.5 -15"
        fill="none"
        stroke={STEM}
        strokeWidth="0.9"
      />
      <path
        d="M-4.4 -16 q-.8 -4.2 .6 -6.2 l1.3 1.7 l1.3 -1.7 q1.4 2 .6 6.2 q-1.9 1.4 -3.8 0z"
        fill={accent}
      />
      <path
        d="M-1.6 -18 q-.8 -4.2 .6 -6.4 l1.3 1.7 l1.3 -1.7 q1.4 2.2 .6 6.4 q-1.9 1.4 -3.8 0z"
        fill={petal}
      />
      <path
        d="M.6 -15 q-.8 -4 .6 -6 l1.3 1.6 l1.3 -1.6 q1.4 2 .6 6 q-1.9 1.4 -3.8 0z"
        fill={accent}
      />
      {[-5, -3.5, 4, 5.5].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={-12 - (i % 2) * 5}
          r="0.8"
          fill="#FFFDF7"
          stroke="#C8BFAE"
          strokeWidth="0.2"
        />
      ))}
      <path d="M-4.5 -7H4.5L3.6 0H-3.6Z" fill={CERAMIC} stroke={CERAMIC_LINE} strokeWidth="0.4" />
      <path d="M-1.6 -6.6V-.4 M0 -6.6V-.4 M1.6 -6.6V-.4" stroke={CERAMIC_LINE} strokeWidth="0.3" />
    </g>
  );
}

function Gypsophila() {
  const dots: [number, number][] = [
    [-6, -22],
    [-3.5, -26],
    [-1, -23],
    [1.5, -27],
    [4, -23],
    [6.5, -21],
    [-4.5, -17],
    [0, -19],
    [4.5, -17],
  ];
  return (
    <g>
      <path
        d="M0 -7L-6 -21 M0 -7L-3 -25 M0 -7L1.5 -26 M0 -7L6 -22 M0 -7L-4 -16 M0 -7L4 -16"
        fill="none"
        stroke={STEM}
        strokeWidth="0.5"
      />
      {dots.map(([x, y]) => (
        <circle
          key={`${x}${y}`}
          cx={x}
          cy={y}
          r="1.1"
          fill="#FFFDF7"
          stroke="#C8BFAE"
          strokeWidth="0.25"
        />
      ))}
      <path
        d="M-4.2 -8H4.2L3.8 0H-3.8Z"
        fill="#DCEBE4"
        fillOpacity="0.8"
        stroke="#8FA99C"
        strokeWidth="0.4"
      />
      <path d="M-4.1 -5.5H4.1" stroke="#9A7B52" strokeWidth="0.7" />
    </g>
  );
}

function RoseJug({ accent, petal }: { accent: string; petal: string }) {
  return (
    <g>
      <path
        d="M0 -10L-5 -18 M0 -10L0 -21 M0 -10L5 -17"
        fill="none"
        stroke={STEM}
        strokeWidth="0.7"
      />
      <path d="M-6 -15 q-4 -1 -3 -4 q4 0 3 4z M6 -14 q4 -1 3 -4 q-4 0 -3 4z" fill={LEAF} />
      <circle cx="-5" cy="-18" r="2.7" fill={accent} />
      <circle cx="0" cy="-21" r="2.9" fill={petal} />
      <circle cx="5" cy="-17" r="2.5" fill={accent} />
      <circle cx="0" cy="-21" r="0.9" fill="#FFF1C7" />
      <path
        d="M-5.4 0 C-6.6 -6 -5 -9.4 -2.8 -10.4 H2.8 C5 -9.4 6.6 -6 5.4 0Z"
        fill={CERAMIC}
        stroke={CERAMIC_LINE}
        strokeWidth="0.4"
      />
      <path
        d="M5.4 -8 q4.8 0 3.8 4.2 q-.7 2.4 -3.6 2.4"
        fill="none"
        stroke={CERAMIC_LINE}
        strokeWidth="0.9"
      />
      <circle cx="0" cy="-5" r="1.6" fill={petal} fillOpacity="0.8" />
    </g>
  );
}

function ClothPattern({
  id,
  sceneIndex,
  accent,
}: {
  id: string;
  sceneIndex: number;
  accent: string;
}) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill="#FFF7F0" />
      {sceneIndex === 0 ? (
        <g fill={accent} fillOpacity="0.75">
          <path d="M2 1.2a.9.9 0 1 1 1.8.2a.9.9 0 1 1 .2 1.8a.9.9 0 1 1-1.8.2A.9.9 0 1 1 2 1.2Z" />
          <path d="M4 4.9q1.4-1.8 1.7-.6Q5 5.6 4 4.9Z" fill={LEAF} />
        </g>
      ) : sceneIndex === 1 ? (
        <g fill={accent} fillOpacity="0.48">
          <rect width="3" height="6" />
          <rect width="6" height="3" />
        </g>
      ) : (
        <g fill={accent} fillOpacity="0.85">
          <circle cx="1.5" cy="1.5" r="0.8" />
          <circle cx="4.5" cy="4.5" r="0.8" />
        </g>
      )}
    </pattern>
  );
}

const EDISON_STOPS = [0.12, 0.3, 0.5, 0.7, 0.88];

function Lights({ edison }: { edison: boolean }) {
  if (edison) {
    return (
      <g data-decoration="string_lights">
        <path d="M15 3 Q160 15 305 3" fill="none" stroke="#6B5A45" strokeWidth="0.9" />
        {EDISON_STOPS.map((t) => {
          const x = 15 + 290 * t;
          const y = 3 + 12 * t * (1 - t);
          return (
            <g key={t} transform={`translate(${r(x)} ${r(y)}) scale(1.2)`}>
              <line y2="2.5" stroke="#6B5A45" strokeWidth="0.5" />
              <circle cy="7" r="5" fill="#FFD27A" fillOpacity="0.25" />
              <path
                d="M0 2.5 c-2.3 0 -3 3.2 -1.9 5 q1.9 2.4 3.8 0 c1.1 -1.8 .4 -5 -1.9 -5z"
                fill="#F6B955"
                stroke="#9C6B2E"
                strokeWidth="0.4"
              />
              <path d="M0 4.3 v3.2" stroke="#FFF1C7" strokeWidth="0.4" />
            </g>
          );
        })}
      </g>
    );
  }
  return (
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
          r="2.4"
          fill="#FFE7A1"
          stroke="#9C7742"
          strokeWidth="0.45"
        />
      ))}
    </g>
  );
}

// 小さな置き物は、商品を置いていない段の区画に、間をあけて置く（同じ場所に重ならない）。
function propSpots(
  layout: Layout,
  items: readonly PreviewItem[],
  decorations: readonly DecorationKey[],
) {
  const kinds = PROP_DECORATION_KEYS.filter((key) => decorations.includes(key));
  const taken = new Set(
    items.filter((item) => item.zone === "tier").map((item) => `${item.tier}:${item.slot}`),
  );
  const free = layout.tiers.flatMap((tier, t) =>
    tier.centers.flatMap((cx, s) =>
      taken.has(`${t + 1}:${s + 1}`) ? [] : [{ cx, baseY: tier.baseY, size: tier.slotW }],
    ),
  );
  if (kinds.length === 0 || free.length === 0) return [];
  return kinds.slice(0, free.length).map((kind, k) => {
    const spot = free[Math.floor(((k + 0.5) * free.length) / Math.min(kinds.length, free.length))];
    return { kind, cx: spot.cx, baseY: spot.baseY, size: Math.min(spot.size * 0.9, 38) };
  });
}

// 写真のような空気感: 上からのあたたかい光、まわりのうすい影、こまかい粒。商品や飾りの上に重ねる。
function Atmosphere({ layout, margin }: { layout: Layout; margin: number }) {
  const id = useId();
  const box = {
    x: -margin,
    y: margin > 0 ? -34 : 0,
    width: layout.width + 2 * margin,
    height: layout.height + (margin > 0 ? 34 : 0),
  };
  return (
    <g aria-hidden="true" data-atmosphere className="pointer-events-none">
      <defs>
        <radialGradient id={`${id}-light`} cx="32%" cy="6%" r="85%">
          <stop stopColor="#FFF1CC" stopOpacity=".34" />
          <stop offset=".55" stopColor="#FFF1CC" stopOpacity=".08" />
          <stop offset="1" stopColor="#FFF1CC" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-vignette`} cx="50%" cy="46%" r="78%">
          <stop offset=".58" stopColor="#24120A" stopOpacity="0" />
          <stop offset="1" stopColor="#24120A" stopOpacity=".34" />
        </radialGradient>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.22  0 0 0 0 0.14  0 0 0 0 0.08  0 0 0 1.5 -0.55" />
        </filter>
      </defs>
      <rect {...box} fill={`url(#${id}-light)`} />
      <rect {...box} fill={`url(#${id}-vignette)`} />
      <rect {...box} filter={`url(#${id}-grain)`} opacity=".15" className="mix-blend-multiply" />
    </g>
  );
}
function Decorations({
  layout,
  items,
  colors,
  decorations,
  mainProductId,
  sceneIndex,
}: {
  layout: Layout;
  items: readonly PreviewItem[];
  colors: readonly ColorKey[];
  decorations: readonly DecorationKey[];
  mainProductId?: number;
  sceneIndex: number;
}) {
  const patternId = useId();
  const standing = items.filter((item) => item.zone === "tier");
  const featured = standing.find((item) => item.id === mainProductId) ?? standing[0];
  const flowerTier = layout.tiers[(featured?.tier ?? 1) - 1] ?? layout.tiers[0];
  const row = standing.filter((item) => item.tier === (featured?.tier ?? 1));
  const left =
    row.reduce((sum, item) => sum + item.slot, 0) <=
    (row.length * (flowerTier.centers.length + 1)) / 2;
  const flowerX = left ? layout.width - 10 : 10;
  const [accent = "#B8616D", petal = accent] = colors.map((color) => COLORS[color].hex);
  const mat = layout.kind === "table" ? "table_runner" : "shelf_liner";
  const props = propSpots(layout, items, decorations);

  return (
    <g aria-hidden="true">
      {decorations.includes(mat) && (
        <g data-decoration={mat}>
          <defs>
            <ClothPattern id={patternId} sceneIndex={sceneIndex} accent={accent} />
          </defs>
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
                height={mat === "table_runner" ? 8 : 6}
                fill={`url(#${patternId})`}
                stroke={accent}
                strokeWidth="0.6"
                rx="1.5"
              />
            );
          })}
        </g>
      )}
      {decorations.includes("flowers") && (
        <g
          data-decoration="flowers"
          transform={`translate(${flowerX} ${flowerTier.baseY}) scale(1.25)`}
        >
          {sceneIndex === 0 ? (
            <Tulip accent={accent} petal={petal} />
          ) : sceneIndex === 1 ? (
            <Gypsophila />
          ) : (
            <RoseJug accent={accent} petal={petal} />
          )}
        </g>
      )}
      {decorations.includes("string_lights") && <Lights edison={sceneIndex === 2} />}
      {props.map((spot) => (
        <DecorProp key={spot.kind} {...spot} accent={petal} />
      ))}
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
  valentine = false,
  mainProductId,
  featuredIds = [],
  label = "陳列のプレビュー（参考表示）",
  className = "",
}: Fixtureish & {
  items: readonly PreviewItem[];
  colors?: readonly ColorKey[];
  decorations?: readonly DecorationKey[];
  sceneIndex?: number;
  christmas?: boolean;
  valentine?: boolean;
  mainProductId?: number;
  featuredIds?: readonly number[];
  label?: string;
  className?: string;
}) {
  const shadow = useId();
  const layout = buildLayout({ kind, tiers, slotsPerTier, wallSlots, floorSlots });
  const variant = sceneIndex === 1 || sceneIndex === 2 ? sceneIndex : 0;
  const seasonal = christmas || valentine;
  const viewBox = seasonal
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
      <defs>
        <radialGradient id={`${shadow}-glow`}>
          <stop stopColor="#FFD97A" stopOpacity=".75" />
          <stop offset=".6" stopColor="#FFD97A" stopOpacity=".28" />
          <stop offset="1" stopColor="#FFD97A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={shadow}>
          <stop stopColor="#573625" stopOpacity=".46" />
          <stop offset=".58" stopColor="#573625" stopOpacity=".25" />
          <stop offset="1" stopColor="#573625" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Background
        layout={layout}
        palette={colors}
        sceneIndex={variant}
        christmas={christmas}
        valentine={valentine && !christmas}
      />
      {christmas && <ChristmasDecor layout={layout} sceneIndex={variant} />}
      {valentine && !christmas && (
        <ValentineDecor layout={layout} sceneIndex={variant} colors={colors} />
      )}
      {seasonal &&
        layout.kind === "shelf" &&
        layout.tiers.length >= 3 &&
        layout.wall &&
        !placed.some(({ item }) => item.zone === "wall") &&
        (christmas ? (
          <ChristmasWall y={layout.wall.top + 32} sceneIndex={variant} />
        ) : (
          <ValentineWall y={layout.wall.top + 32} colors={colors} />
        ))}
      <Decorations
        layout={layout}
        items={placed.map(({ item }) => item)}
        colors={colors}
        decorations={decorations}
        sceneIndex={variant}
        mainProductId={mainProductId}
      />
      {placed.map(({ item, spot }) => {
        const wall = item.zone === "wall";
        const railY = layout.wall?.railY ?? 0;
        const featured = featuredIds.includes(item.id);
        const main = item.id === mainProductId;
        return (
          <g
            key={`${item.zone}-${item.tier ?? 0}-${item.slot}`}
            data-zone={item.zone}
            data-tier={item.zone === "tier" ? item.tier : undefined}
            data-slot={item.slot}
            data-product-id={item.id}
            data-featured={featured ? "true" : undefined}
            data-main={main ? "true" : undefined}
          >
            <title>{item.name}</title>
            {featured && (
              <ellipse
                cx={r(spot.cx)}
                cy={r(spot.y + spot.size * 0.5)}
                rx={r(spot.size * 0.6)}
                ry={r(spot.size * 0.56)}
                fill={`url(#${shadow}-glow)`}
                opacity={main ? "0.85" : "0.55"}
                aria-hidden="true"
              />
            )}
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
                rx={r(spot.size * 0.48)}
                ry="3.3"
                fill={`url(#${shadow})`}
                aria-hidden="true"
              />
            )}
            <PreviewProductImage product={item} spot={spot} hanging={wall} />
            {main && (
              <path
                d="M0 -5L1.6 -1.6L5.2 -1.2L2.5 1.2L3.2 4.8L0 3L-3.2 4.8L-2.5 1.2L-5.2 -1.2L-1.6 -1.6Z"
                transform={`translate(${r(spot.cx)} ${r(spot.y - 6)})`}
                fill="#E8A92A"
                stroke="#8A5A12"
                strokeWidth="0.5"
                aria-hidden="true"
              />
            )}
          </g>
        );
      })}
      <Atmosphere layout={layout} margin={seasonal ? 48 : 0} />
    </svg>
  );
}
