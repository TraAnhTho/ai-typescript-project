import { ColorDot } from "@/components/product-illustration";
import { colorLabel, decorationLabel } from "@/lib/catalog";
import { themeMotif } from "@/lib/theme-scenes";

// 陳列案の詳細（スタジオの右、保存した計画の詳細）で使う、配色と飾りの表示。

export function ColorList({ colors }: { colors: readonly string[] }) {
  return (
    <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
      {colors.map((color) => (
        <li key={color} className="flex items-center gap-1">
          <ColorDot color={color} size={18} />
          <span>{colorLabel(color)}</span>
        </li>
      ))}
    </ul>
  );
}

// 背景のテーマの飾り（クリスマス、バレンタイン）と、飾りの名前。どちらもないときは「なし」。
export function DecorationList({
  theme,
  sceneIndex,
  decorations,
}: {
  theme: string;
  sceneIndex: number;
  decorations: readonly string[];
}) {
  const seasonalMotif = themeMotif(theme, sceneIndex);
  if (!seasonalMotif && decorations.length === 0) return <>なし</>;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1">
      {seasonalMotif && <li className="w-full">{seasonalMotif}</li>}
      {decorations.map((key) => (
        <li key={key}>{decorationLabel(key)}</li>
      ))}
    </ul>
  );
}
