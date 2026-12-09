import type { FixtureKind } from "@/lib/catalog";

// 陳列場所の小さな絵（図）。壁の区画は上、段は中、床の区画は下に並べる。
// 一覧で使う。あとのタスクの小さなプレビューでも同じ部品を使う。
type Props = {
  kind: string;
  tiers: number;
  slotsPerTier: number;
  wallSlots: number;
  floorSlots: number;
  className?: string;
};

const W = 96;
const H = 84;
const X0 = 8;
const X1 = 88;

function row(count: number, x0: number, x1: number, y: number, h: number) {
  if (count <= 0) return [];
  const gap = 3;
  const w = Math.min((x1 - x0 - gap * (count - 1)) / count, 14);
  const total = w * count + gap * (count - 1);
  const start = (x0 + x1) / 2 - total / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: start + i * (w + gap),
    y,
    width: w,
    height: h,
  }));
}

export function FixtureMini({
  kind,
  tiers,
  slotsPerTier,
  wallSlots,
  floorSlots,
  className = "",
}: Props) {
  const k = kind as FixtureKind;
  const top = 17;
  const bottom = k === "table" ? 48 : 62;
  const tierH = (bottom - top) / Math.max(tiers, 1);

  const tierCells = Array.from({ length: tiers }, (_, t) => {
    const y0 = top + t * tierH;
    const h = Math.min(tierH - 6, 12);
    return row(slotsPerTier, X0 + 4, X1 - 4, y0 + tierH - h - 3, h);
  });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="陳列場所の小さな絵"
      className={`text-ink ${className}`.trim()}
    >
      {row(wallSlots, X0, X1, 2, 10).map((c, i) => (
        <rect
          key={`w${i}`}
          {...c}
          rx="1.5"
          className="fill-sage/40 stroke-sage"
          strokeWidth="1"
          strokeDasharray="2 1.5"
        />
      ))}

      {k === "window" && (
        <>
          <rect
            x={X0}
            y={top}
            width={X1 - X0}
            height={bottom - top}
            rx="2"
            className="fill-primary-soft stroke-current"
            strokeWidth="1.5"
          />
          <path
            d={`M${W / 2} ${top} V${bottom}`}
            className="stroke-current"
            strokeWidth="1"
            opacity="0.5"
          />
          <rect
            x={X0 - 3}
            y={bottom}
            width={X1 - X0 + 6}
            height="4"
            rx="1"
            className="fill-honey/60 stroke-current"
            strokeWidth="1.2"
          />
        </>
      )}
      {k === "shelf" && (
        <>
          <rect
            x={X0}
            y={top}
            width={X1 - X0}
            height={bottom - top}
            className="fill-card-alt stroke-current"
            strokeWidth="1.5"
          />
          {Array.from({ length: tiers }, (_, t) => (
            <rect
              key={`p${t}`}
              x={X0 - 1}
              y={top + (t + 1) * tierH - 2}
              width={X1 - X0 + 2}
              height="3"
              className="fill-honey/70 stroke-current"
              strokeWidth="1"
            />
          ))}
        </>
      )}
      {k === "table" && (
        <>
          <rect
            x={X0 - 2}
            y={bottom}
            width={X1 - X0 + 4}
            height="5"
            rx="1.5"
            className="fill-honey/70 stroke-current"
            strokeWidth="1.2"
          />
          <path
            d={`M${X0 + 6} ${bottom + 5} V72 M${X1 - 6} ${bottom + 5} V72`}
            className="stroke-current"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}

      {tierCells.flat().map((c, i) => (
        <rect
          key={`c${i}`}
          {...c}
          rx="1.5"
          className="fill-terracotta/35 stroke-terracotta"
          strokeWidth="1"
        />
      ))}

      <path d={`M2 81 H${W - 2}`} className="stroke-line" strokeWidth="2" strokeLinecap="round" />
      {row(floorSlots, X0, X1, 69, 10).map((c, i) => (
        <rect
          key={`f${i}`}
          {...c}
          rx="1.5"
          className="fill-sage/40 stroke-sage"
          strokeWidth="1"
          strokeDasharray="2 1.5"
        />
      ))}
    </svg>
  );
}
