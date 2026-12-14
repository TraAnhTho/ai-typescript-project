// 案の順番で決まる、バレンタインの背景。商品データや AI が選んだ飾り（decorations）とは別に、背景と縁に描く。
// 色は、案の配色（colors）から作る。
export const VALENTINE_SCENES = [
  { name: "ハートの連なり", motif: "ハートのガーランド" },
  { name: "リボンのギフト", motif: "大きなリボン" },
  { name: "花びらのロマンス", motif: "舞い散る花びら" },
] as const satisfies ReadonlyArray<{ name: string; motif: string }>;

export function isValentineTheme(theme: string): boolean {
  return /バレンタイン|ヴァレンタイン|valentine/iu.test(theme.normalize("NFKC"));
}
