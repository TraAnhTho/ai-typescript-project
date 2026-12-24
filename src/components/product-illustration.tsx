import { useId, type ReactNode } from "react";
import { COLORS, type ColorKey, type ProductKind } from "@/lib/catalog";
import { PhotoTintFilter } from "@/components/photo-tint-filter";
import { resolvePreviewPhoto } from "@/lib/preview-photos";

// 商品のイラスト 16 個（8 種類 × 2）。色は、商品の色のキーで色づけする。
// 一覧、フォームの例、あとのタスクのプレビューで、同じ部品を使う。

function mix(hex: string, target: number, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((n >> shift) & 255) * (1 - amount) + target * amount);
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

type Palette = {
  c: string; // 商品の色
  d: string; // 少し濃い色
  l: string; // 少しうすい色
  a: string; // 商品の色と見分けやすい、飾りの色
};

const CREAM = "#FFF9EC";
const FLAME = "#F2A93B";

function paletteOf(color: ColorKey): Palette {
  const c = COLORS[color]?.hex ?? COLORS.beige.hex;
  const light = luminance(c) > 0.62;
  return {
    c,
    d: mix(c, 0, 0.22),
    l: mix(c, 255, 0.45),
    a: light ? mix(c, 0, 0.4) : mix(c, 255, 0.7),
  };
}

const S = { stroke: "currentColor", strokeWidth: 2, strokeLinejoin: "round" } as const;
const SL = { ...S, strokeLinecap: "round" } as const;

type Draw = (p: Palette) => ReactNode;

const heart =
  "M32 50 C22 43 24 35 29 36 C31 36.5 32 38 32 38 C32 38 33 36.5 35 36 C40 35 42 43 32 50Z";

const ILLUSTRATIONS: Record<ProductKind, readonly [Draw, Draw]> = {
  candle: [
    (p) => (
      <>
        <rect x="17" y="55" width="30" height="5" rx="2" fill={p.d} {...S} />
        <rect x="24" y="22" width="16" height="34" rx="2" fill={p.c} {...S} />
        <path d="M24 30 Q28 34 32 30 Q36 34 40 30" fill="none" stroke={p.l} strokeWidth="2.5" />
        <path d="M32 21 V24" {...SL} />
        <path d="M32 6 C37 12 38 17 32 20 C26 17 27 12 32 6Z" fill={FLAME} {...S} />
      </>
    ),
    (p) => (
      <>
        <path d="M32 12 C36 17 37 21 32 24 C27 21 28 17 32 12Z" fill={FLAME} {...S} />
        <path d="M32 23 V28" {...SL} />
        <rect x="19" y="33" width="26" height="20" rx="3" fill={p.c} {...S} />
        <path
          d="M15 28 H49 V50 Q49 58 41 58 H23 Q15 58 15 50 Z"
          fill={CREAM}
          fillOpacity="0.16"
          {...S}
        />
        <path d="M21 40 H43" stroke={p.l} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  ],
  bath_soap: [
    (p) => (
      <>
        <rect x="9" y="26" width="42" height="24" rx="10" fill={p.c} {...S} />
        <rect x="14" y="30" width="20" height="5" rx="2.5" fill={p.l} />
        <circle cx="48" cy="14" r="6" fill={CREAM} {...S} />
        <circle cx="38" cy="12" r="3" fill={CREAM} {...S} />
        <circle cx="56" cy="24" r="3.5" fill={CREAM} {...S} />
      </>
    ),
    (p) => (
      <>
        <path d="M27 12 H41 V17 H27Z" fill={p.d} {...S} />
        <path d="M41 14 H49" {...SL} />
        <rect x="29" y="17" width="10" height="9" fill={p.d} {...S} />
        <rect x="19" y="26" width="30" height="32" rx="7" fill={p.c} {...S} />
        <rect x="25" y="35" width="18" height="14" rx="2" fill={CREAM} {...S} />
        <path d="M29 40 H39 M29 45 H36" stroke={p.d} strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  ],
  sweets: [
    (p) => (
      <>
        <rect x="9" y="22" width="46" height="32" rx="3" fill={p.c} {...S} />
        <rect x="9" y="22" width="46" height="9" rx="3" fill={p.d} {...S} />
        <path d={heart} fill={p.a} {...S} transform="translate(0 -3)" />
      </>
    ),
    (p) => (
      <>
        <path d="M15 14 H49 L53 54 Q53 58 49 58 H15 Q11 58 11 54Z" fill={p.c} {...S} />
        <path
          d="M15 8 L18 12 L22 8 L26 12 L30 8 L34 12 L38 8 L42 12 L46 8 L49 12 V18 H15Z"
          fill={p.d}
          {...S}
        />
        <circle cx="32" cy="38" r="10" fill={CREAM} {...S} />
        <path d="M27 38 H37 M32 33 V43" stroke={p.d} strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  ],
  plush: [
    (p) => (
      <>
        <ellipse cx="32" cy="52" rx="15" ry="10" fill={p.c} {...S} />
        <circle cx="17" cy="15" r="7" fill={p.c} {...S} />
        <circle cx="47" cy="15" r="7" fill={p.c} {...S} />
        <circle cx="17" cy="15" r="3" fill={p.l} />
        <circle cx="47" cy="15" r="3" fill={p.l} />
        <circle cx="32" cy="29" r="17" fill={p.c} {...S} />
        <ellipse cx="32" cy="35" rx="8" ry="6" fill={CREAM} {...S} />
        <ellipse cx="32" cy="32" rx="2.8" ry="2" fill="currentColor" />
        <circle cx="25" cy="25" r="2" fill="currentColor" />
        <circle cx="39" cy="25" r="2" fill="currentColor" />
      </>
    ),
    (p) => (
      <>
        <ellipse cx="32" cy="56" rx="13" ry="7" fill={p.c} {...S} />
        <ellipse cx="23" cy="14" rx="5.5" ry="13" fill={p.c} {...S} />
        <ellipse cx="41" cy="14" rx="5.5" ry="13" fill={p.c} {...S} />
        <ellipse cx="23" cy="15" rx="2.5" ry="8" fill={p.l} />
        <ellipse cx="41" cy="15" rx="2.5" ry="8" fill={p.l} />
        <circle cx="32" cy="36" r="15" fill={p.c} {...S} />
        <ellipse cx="32" cy="40" rx="2.5" ry="2" fill="#E58AA0" />
        <path d="M32 42 V44 M29 45 Q32 47 35 45" fill="none" {...SL} strokeWidth="1.5" />
        <circle cx="26" cy="33" r="2" fill="currentColor" />
        <circle cx="38" cy="33" r="2" fill="currentColor" />
      </>
    ),
  ],
  tableware: [
    (p) => (
      <>
        <path
          d="M43 28 H48 A8 8 0 0 1 48 44 H42"
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M43 28 H48 A8 8 0 0 1 48 44 H42"
          fill="none"
          stroke={p.c}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M13 20 H45 V48 Q45 56 37 56 H21 Q13 56 13 48Z" fill={p.c} {...S} />
        <ellipse cx="29" cy="20" rx="16" ry="4" fill={p.d} {...S} />
        <path d="M19 32 V44" stroke={p.l} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
    (p) => (
      <>
        <ellipse cx="32" cy="42" rx="27" ry="12" fill={p.c} {...S} />
        <ellipse cx="32" cy="41" rx="18" ry="7" fill={p.l} {...S} />
        <path
          d="M24 12 q-3 4 0 8 M32 8 q-3 4 0 8 M40 12 q-3 4 0 8"
          fill="none"
          stroke={p.d}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </>
    ),
  ],
  towel: [
    (p) => (
      <>
        <rect x="9" y="36" width="46" height="18" rx="3" fill={p.c} {...S} />
        <rect x="12" y="20" width="40" height="18" rx="3" fill={p.l} {...S} />
        <path d="M9 45 H55" stroke={p.a} strokeWidth="2.5" />
        <path d="M12 29 H52" stroke={p.a} strokeWidth="2.5" />
        <path d="M49 38 V54" stroke={p.d} strokeWidth="1.5" strokeDasharray="2 2" />
      </>
    ),
    (p) => (
      <>
        <path d="M32 7 L57 32 L32 57 L7 32Z" fill={p.c} {...S} />
        <path d="M32 7 L57 32 L32 32Z" fill={p.l} {...S} />
        <path
          d="M32 18 L46 32 L32 46 L18 32Z"
          fill="none"
          stroke={p.a}
          strokeWidth="2"
          strokeDasharray="3 2.5"
        />
      </>
    ),
  ],
  stationery: [
    (p) => (
      <g transform="rotate(-6 32 32)">
        <rect x="9" y="14" width="46" height="36" rx="3" fill={p.c} {...S} />
        <path d="M16 26 H34 M16 33 H28" stroke={p.a} strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M46 36 C40 32 41 27 44 27 C45.5 27 46 28.5 46 28.5 C46 28.5 46.5 27 48 27 C51 27 52 32 46 36Z"
          fill={p.a}
        />
      </g>
    ),
    (p) => (
      <>
        <rect x="15" y="7" width="36" height="50" rx="3" fill={p.c} {...S} />
        <rect x="15" y="7" width="8" height="50" rx="2" fill={p.d} {...S} />
        <rect x="28" y="16" width="17" height="12" rx="1.5" fill={CREAM} {...S} />
        <path d="M30 22 H43" stroke={p.d} strokeWidth="2" strokeLinecap="round" />
        <path d="M51 14 V50" stroke={CREAM} strokeWidth="2" opacity="0.7" />
      </>
    ),
  ],
  gift_box: [
    (p) => (
      <>
        <rect x="10" y="29" width="44" height="28" rx="2" fill={p.c} {...S} />
        <rect x="7" y="22" width="50" height="10" rx="2" fill={p.d} {...S} />
        <rect x="28" y="22" width="8" height="35" fill={p.a} {...S} />
        <ellipse cx="23" cy="15" rx="9" ry="6" fill={p.a} transform="rotate(-20 23 15)" {...S} />
        <ellipse cx="41" cy="15" rx="9" ry="6" fill={p.a} transform="rotate(20 41 15)" {...S} />
        <circle cx="32" cy="19" r="3.5" fill={p.a} {...S} />
      </>
    ),
    (p) => (
      <>
        <path d="M22 26 C22 6 42 6 42 26" fill="none" {...SL} strokeWidth="3" />
        <path d="M12 24 H52 L56 56 Q56 61 51 61 H13 Q8 61 8 56Z" fill={p.c} {...S} />
        <path d="M10 36 H54" stroke={p.a} strokeWidth="3" />
        <circle cx="32" cy="43" r="4" fill={p.a} {...S} />
      </>
    ),
  ],
};

export function ProductIllustration({
  kind,
  color,
  illustrationNo,
  size = 40,
  className = "",
  title,
}: {
  kind: string;
  color: string;
  illustrationNo: number;
  size?: number;
  className?: string;
  title?: string;
}) {
  const pair = ILLUSTRATIONS[kind as ProductKind];
  if (!pair) return null;
  const draw = pair[illustrationNo === 2 ? 1 : 0];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`shrink-0 text-ink ${className}`.trim()}
    >
      {draw(paletteOf(color as ColorKey))}
    </svg>
  );
}

// 色の見本の丸（フォームの色の選択と、一覧の色の表示で使う）
export function ColorDot({ color, size = 20 }: { color: string; size?: number }) {
  const hex = COLORS[color as ColorKey]?.hex ?? COLORS.beige.hex;
  return (
    <svg
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden
      className="shrink-0 text-ink/40"
    >
      <circle cx="10" cy="10" r="8.5" fill={hex} stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

// 写真があれば写真、なければイラスト。色が合う写真がないときは、同じ種類の写真に商品の色を重ねる。
export function ProductPhoto({ size = 40, ...props }: Parameters<typeof ProductIllustration>[0]) {
  const resolved = resolvePreviewPhoto(props);
  const filterId = `tint-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  if (!resolved) return <ProductIllustration size={size} {...props} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={props.title ? "img" : undefined}
      aria-label={props.title}
      aria-hidden={props.title ? undefined : true}
      className={`shrink-0 ${props.className ?? ""}`.trim()}
    >
      {resolved.tint ? (
        <defs>
          <PhotoTintFilter id={filterId} hex={resolved.tint} />
        </defs>
      ) : null}
      <image
        data-product-photo={resolved.photo}
        data-product-tint={resolved.tint}
        href={`/preview-assets/products/${resolved.photo}.webp`}
        width="100"
        height="100"
        preserveAspectRatio="xMidYMid meet"
        filter={resolved.tint ? `url(#${filterId})` : undefined}
      />
    </svg>
  );
}

// イラストを入れる、うすい緑の角丸の台（白やクリームのイラストも見えるように、下に影をつける）
export function ProductTile({
  large = false,
  ...props
}: Parameters<typeof ProductIllustration>[0] & { large?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl bg-sage/25 shadow-tile ${large ? "size-16" : "size-14"}`}
    >
      <ProductPhoto size={large ? 48 : 40} {...props} />
    </span>
  );
}
