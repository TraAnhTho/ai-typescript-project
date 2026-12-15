import { z } from "zod";
import { COLOR_KEYS, DECORATION_KEYS, type ColorKey, type DecorationKey } from "@/lib/catalog";
import { placementSchema, type Placement } from "@/lib/plan";

// 保存した陳列計画を、画面に出すときの決まり（docs/design.md「主役の商品の表示」）。

// 主役として出すのは、商品が今もあり、かつ今の置き場所のどこかに置かれているときだけ。
// そうでないときは null（画面は「主役の商品なし」と出す）。
export function resolveMainProduct<P extends { id: number }>(
  mainProductId: number,
  placements: readonly Placement[],
  products: readonly P[],
): P | null {
  if (!placements.some((p) => p.productId === mainProductId)) return null;
  return products.find((p) => p.id === mainProductId) ?? null;
}

// 置き場所に出てくる商品だけ（一覧の小さなプレビュー用）。消された商品は入らない。
export function productsInPlacements<P extends { id: number }>(
  placements: readonly Placement[],
  products: readonly P[],
): P[] {
  const ids = new Set(placements.map((p) => p.productId));
  return products.filter((p) => ids.has(p.id));
}

// 列（json）の値を、画面で使える形にする。形が合わない値は、空として扱う（画面は止まらない）。
export function parsePlacements(value: unknown): Placement[] {
  const parsed = z.array(placementSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function parseColors(value: unknown): ColorKey[] {
  const parsed = z.array(z.enum(COLOR_KEYS)).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function parseDecorations(value: unknown): DecorationKey[] {
  const parsed = z.array(z.enum(DECORATION_KEYS)).safeParse(value);
  return parsed.success ? parsed.data : [];
}
