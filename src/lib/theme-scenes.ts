import { CHRISTMAS_SCENES, isChristmasTheme } from "@/lib/christmas-scenes";
import { isValentineTheme, VALENTINE_SCENES } from "@/lib/valentine-scenes";

// テーマで決まる背景のイラスト（クリスマス、バレンタイン）。どちらでもないテーマは null。
// クリスマスを先に調べる（両方の言葉が入っていたときは、クリスマス）。
export type ThemeKind = "christmas" | "valentine";

export function themeKindOf(theme: string): ThemeKind | null {
  if (isChristmasTheme(theme)) return "christmas";
  if (isValentineTheme(theme)) return "valentine";
  return null;
}

// 案の番号（0 から）の背景の飾りの名前。背景がないテーマでは undefined。
export function themeMotif(theme: string, index: number): string | undefined {
  const kind = themeKindOf(theme);
  if (kind === "christmas") return CHRISTMAS_SCENES[index]?.motif;
  if (kind === "valentine") return VALENTINE_SCENES[index]?.motif;
  return undefined;
}
