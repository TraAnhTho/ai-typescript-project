import type { Placement } from "@/lib/plan";
import { slotKey, type FixtureShape } from "@/lib/plan";

// 詳細の画面で、区画ごとの選択欄を作るための、画面の中だけの決まり。

export type Cell = {
  key: string;
  zone: "wall" | "tier" | "floor";
  tier?: number;
  slot: number;
  label: string;
};

// 壁、段（上から）、床の順に、すべての区画を返す
export function cellsOf(fixture: FixtureShape): Cell[] {
  const cells: Cell[] = [];
  for (let slot = 1; slot <= fixture.wallSlots; slot++) {
    cells.push({
      key: slotKey({ zone: "wall", slot }),
      zone: "wall",
      slot,
      label: `壁の ${slot} 番目`,
    });
  }
  for (let tier = 1; tier <= fixture.tiers; tier++) {
    for (let slot = 1; slot <= fixture.slotsPerTier; slot++) {
      cells.push({
        key: slotKey({ zone: "tier", tier, slot }),
        zone: "tier",
        tier,
        slot,
        label: `${tier} 段目の ${slot} 番目`,
      });
    }
  }
  for (let slot = 1; slot <= fixture.floorSlots; slot++) {
    cells.push({
      key: slotKey({ zone: "floor", slot }),
      zone: "floor",
      slot,
      label: `床の ${slot} 番目`,
    });
  }
  return cells;
}

// 区画の目印 → 商品番号。消された商品（products にない）の区画は、空として入れない。
export function toSelection(
  placements: readonly Placement[],
  products: readonly { id: number }[],
): Record<string, number> {
  const ids = new Set(products.map((p) => p.id));
  const selection: Record<string, number> = {};
  for (const p of placements) {
    if (ids.has(p.productId)) selection[slotKey(p)] = p.productId;
  }
  return selection;
}

// 選択を、送る置き場所の一覧にする。空の区画は入れない。壁と床には tier を入れない。
export function toPlacements(
  cells: readonly Cell[],
  selection: Record<string, number>,
): Placement[] {
  return cells.flatMap((cell) => {
    const productId = selection[cell.key];
    if (productId === undefined) return [];
    return [
      {
        productId,
        zone: cell.zone,
        ...(cell.zone === "tier" ? { tier: cell.tier } : {}),
        slot: cell.slot,
      },
    ];
  });
}

// 区画 from の商品を、区画 to に動かす。to に商品があれば入れ替える。元の選択は変えない。
export function moveOrSwap(
  selection: Record<string, number>,
  from: string,
  to: string,
): Record<string, number> {
  const next = { ...selection };
  const moving = next[from];
  if (moving === undefined || from === to) return next;
  const target = next[to];
  next[to] = moving;
  if (target === undefined) delete next[from];
  else next[from] = target;
  return next;
}

// 1 つの区画を変える（productId が null なら空にする）。元の選択は変えない。
export function withCell(
  selection: Record<string, number>,
  key: string,
  productId: number | null,
): Record<string, number> {
  const next = { ...selection };
  if (productId === null) delete next[key];
  else next[key] = productId;
  return next;
}
