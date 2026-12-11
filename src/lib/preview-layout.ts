import type { FixtureKind, ProductKind, Zone } from "@/lib/catalog";

// プレビューの図形の位置を決める（数だけ。描くのは src/components/fixture-preview.tsx）。
// 区画は、データの上の位置だけ。段は 1 枚の長い棚板で、区画ごとの仕切りや枠は描かない。
// 1 つの区画には 1 つの商品だけ。商品の底を、棚板・床・壁の線にそろえる。

export const VIEW_W = 320;

const TOP = 6;
const WALL_H = 70;
const GAP = 6;
const TIER_H = 62;
const BOARD_H = 7;
const FLOOR_H = 58;
const FLOOR_STRIP = 14;
const LEG_H = 58;
const LEG_H_PLAIN = 36;

// イラスト（64 × 64）の中で、絵の底がある高さ。棚板に置くとき、底をそろえるために使う。
const BOTTOM: Record<ProductKind, readonly [number, number]> = {
  candle: [60, 58],
  bath_soap: [50, 58],
  sweets: [54, 58],
  plush: [62, 63],
  tableware: [56, 54],
  towel: [54, 57],
  stationery: [53, 57],
  gift_box: [57, 61],
};

// 種類ごとの大きさ。どれも 1 以下で、区画の幅を超えない。
const SCALE: Record<ProductKind, number> = {
  candle: 1,
  bath_soap: 0.95,
  sweets: 0.95,
  plush: 1,
  tableware: 0.9,
  towel: 0.9,
  stationery: 0.85,
  gift_box: 1,
};

export type Fixtureish = {
  kind: string;
  tiers: number;
  slotsPerTier: number;
  wallSlots: number;
  floorSlots: number;
};

type Strip = { centers: number[]; slotW: number; baseY: number; cap: number };

export type Layout = {
  kind: FixtureKind;
  width: number;
  height: number;
  wall: (Strip & { railY: number; top: number; bottom: number }) | null;
  tiers: (Strip & { top: number; boardTop: number; bottom: number })[];
  block: { top: number; bottom: number; x0: number; x1: number; innerX0: number; innerX1: number };
  legs: { xs: number[]; top: number; bottom: number } | null;
  floor: Strip & { lineY: number; bottom: number };
};

function strip(count: number, x0: number, x1: number, baseY: number, cap: number, max = Infinity) {
  const slotW = Math.min((x1 - x0) / Math.max(count, 1), max);
  const start = (x0 + x1) / 2 - (slotW * count) / 2;
  return {
    centers: Array.from({ length: count }, (_, i) => start + slotW * (i + 0.5)),
    slotW,
    baseY,
    cap,
  };
}

const INNER: Record<FixtureKind, [number, number]> = {
  shelf: [14, 306],
  table: [18, 302],
  window: [22, 298],
};

export function buildLayout(f: Fixtureish): Layout {
  const kind = (["shelf", "table", "window"].includes(f.kind) ? f.kind : "shelf") as FixtureKind;
  const [ix0, ix1] = INNER[kind];
  const hasWall = f.wallSlots > 0;
  const hasFloor = f.floorSlots > 0;

  const wallTop = TOP;
  const wall = hasWall
    ? {
        ...strip(f.wallSlots, 14, 306, wallTop + WALL_H - 6, 50, 64),
        railY: wallTop + 5,
        top: wallTop,
        bottom: wallTop + WALL_H,
      }
    : null;

  const blockTop = hasWall ? wallTop + WALL_H + GAP : TOP + 8;
  const tierCount = kind === "table" ? 1 : Math.max(f.tiers, 1);
  const tiers = Array.from({ length: tierCount }, (_, t) => {
    const top = blockTop + t * TIER_H;
    const boardTop = top + TIER_H - BOARD_H;
    return {
      ...strip(f.slotsPerTier, ix0, ix1, boardTop + 2, 50),
      top,
      boardTop,
      bottom: top + TIER_H,
    };
  });
  const blockBottom = blockTop + tierCount * TIER_H;
  const [bx0, bx1] = kind === "shelf" ? [4, 316] : [10, 310];

  let legs: Layout["legs"] = null;
  let floor: Layout["floor"];
  if (kind === "table") {
    const legH = hasFloor ? LEG_H : LEG_H_PLAIN;
    const legsBottom = blockBottom + legH;
    legs = { xs: [26, 294], top: blockBottom, bottom: legsBottom };
    // テーブルの下の床。2 本の脚のあいだに、商品を置く。
    floor = {
      ...strip(f.floorSlots, 46, 274, legsBottom - 3, Math.max(legH - 10, 20), 64),
      lineY: legsBottom - 12,
      bottom: legsBottom + 12,
    };
  } else {
    const floorH = hasFloor ? FLOOR_H : FLOOR_STRIP;
    floor = {
      ...strip(f.floorSlots, 14, 306, blockBottom + floorH - 8, 44, 64),
      lineY: blockBottom,
      bottom: blockBottom + floorH,
    };
  }

  return {
    kind,
    width: VIEW_W,
    height: floor.bottom + 4,
    wall,
    tiers,
    block: { top: blockTop, bottom: blockBottom, x0: bx0, x1: bx1, innerX0: ix0, innerX1: ix1 },
    legs,
    floor,
  };
}

// x, y は、イラスト（正方形）の左上。絵の底が baseY に来るように、y を決める。
export type ItemSpot = { cx: number; baseY: number; size: number; x: number; y: number };

// 区画の中の商品の位置。区画が陳列場所の中になければ null（描かない）。
export function spotFor(
  layout: Layout,
  ref: { zone: Zone | string; tier?: number | null; slot: number },
  product: { kind: string; illustrationNo: number },
): ItemSpot | null {
  let strip: Strip | undefined;
  if (ref.zone === "wall") strip = layout.wall ?? undefined;
  else if (ref.zone === "floor") strip = layout.floor.centers.length > 0 ? layout.floor : undefined;
  else if (ref.zone === "tier" && ref.tier != null) strip = layout.tiers[ref.tier - 1];
  if (!strip) return null;
  if (!Number.isInteger(ref.slot) || ref.slot < 1 || ref.slot > strip.centers.length) return null;

  const kind = product.kind as ProductKind;
  const scale = SCALE[kind] ?? 0.9;
  const size = Math.min(strip.slotW * 0.94, strip.cap) * scale;
  const bottom = (BOTTOM[kind] ?? [60, 60])[product.illustrationNo === 2 ? 1 : 0];
  const cx = strip.centers[ref.slot - 1];
  return {
    cx,
    baseY: strip.baseY,
    size,
    x: cx - size / 2,
    y: strip.baseY - (size * bottom) / 64,
  };
}
