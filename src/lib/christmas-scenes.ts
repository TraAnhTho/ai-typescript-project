import type { ColorKey } from "@/lib/catalog";

// 案の順番で決まる背景。商品データや AI が選んだ飾りとは別に描く。
export const CHRISTMAS_SCENES = [
  {
    name: "赤と緑のクリスマス",
    motif: "ツリー・赤いチェックのラグ",
    colors: ["red", "dark_green", "cream"],
  },
  {
    name: "森のクリスマス",
    motif: "小さな針葉樹・枝のガーランド",
    colors: ["dark_green", "gold", "brown"],
  },
  {
    name: "雪と灯りのクリスマス",
    motif: "雪の結晶・白金のリース",
    colors: ["cream", "light_blue", "gold"],
  },
] as const satisfies ReadonlyArray<{ name: string; motif: string; colors: readonly ColorKey[] }>;

export function isChristmasTheme(theme: string): boolean {
  return /クリスマス|christmas|xmas|no[eë]l/iu.test(theme.normalize("NFKC"));
}
