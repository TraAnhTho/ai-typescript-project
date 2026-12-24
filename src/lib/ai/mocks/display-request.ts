import {
  COLOR_KEYS,
  COLORS,
  DECORATION_KEYS,
  PRODUCT_KIND_KEYS,
  PRODUCT_KINDS,
  type ColorKey,
  type DecorationKey,
  type ProductKind,
} from "@/lib/catalog";

// AI_MOCK=true のとき、陳列の希望（自由な文）から、モックが使えるものだけを取り出す。
// 取り出すのは、商品の種類・色・飾りの言葉だけ。どれも、catalog.ts の決まったキーに直す。
// 同じ文なら、いつも同じ結果。キーにない言葉は、無視する。

export type DisplayRequestHints = {
  kinds: ProductKind[];
  colors: ColorKey[];
  decorations: DecorationKey[];
};

const KIND_WORDS: Record<ProductKind, string[]> = {
  candle: ["キャンドル", "ろうそく"],
  bath_soap: ["バス・ソープ", "ソープ", "せっけん", "石けん", "石鹸"],
  sweets: ["チョコ・お菓子", "チョコ", "お菓子", "おかし"],
  plush: ["ぬいぐるみ", "くま", "うさぎ"],
  tableware: ["マグカップ", "食器", "お皿", "小皿"],
  towel: ["タオル", "ハンカチ"],
  stationery: ["カード", "文房具", "ノート"],
  gift_box: ["ギフトボックス", "ギフト", "手さげ袋", "リボン"],
};

const DECORATION_WORDS: Record<DecorationKey, RegExp> = {
  flowers: /チューリップ|かすみ草|水さし|花(?!びら)/u,
  shelf_liner: /レース|ギンガム|しき紙|敷き紙|しき物|敷物/u,
  table_runner: /テーブルランナー|ランナー/u,
  string_lights: /ライト|電飾|イルミ|エジソン/u,
  lamp: /ランプ|あかり|灯り/u,
  plant: /観葉植物|植物|グリーン|多肉/u,
  frame: /写真立て|フォトフレーム|額/u,
  basket: /かご|カゴ|バスケット/u,
  ribbon: /リボン/u,
};

function byPosition<T>(found: [T, number][]): T[] {
  return found.sort((a, b) => a[1] - b[1]).map(([key]) => key);
}

export function parseDisplayRequest(request: string | undefined): DisplayRequestHints {
  const text = (request ?? "").normalize("NFKC");
  if (text.trim() === "") return { kinds: [], colors: [], decorations: [] };

  const kinds = byPosition(
    PRODUCT_KIND_KEYS.flatMap((key): [ProductKind, number][] => {
      const words = [PRODUCT_KINDS[key].label, ...KIND_WORDS[key]];
      const at = words.map((word) => text.indexOf(word)).filter((i) => i >= 0);
      return at.length > 0 ? [[key, Math.min(...at)]] : [];
    }),
  );

  // 長い名前を先に探し、見つけた文字は消す（「薄ピンク」の中の「ピンク」を別の色にしない）。
  let rest = text;
  const colorHits: [ColorKey, number][] = [];
  for (const key of [...COLOR_KEYS].sort(
    (a, b) => COLORS[b].label.length - COLORS[a].label.length,
  )) {
    const label = COLORS[key].label;
    const at = rest.indexOf(label);
    if (at < 0) continue;
    colorHits.push([key, at]);
    rest = rest.replaceAll(label, "　".repeat(label.length));
  }
  const colors = byPosition(colorHits);

  const decorations = byPosition(
    DECORATION_KEYS.flatMap((key): [DecorationKey, number][] => {
      const at = text.search(DECORATION_WORDS[key]);
      return at >= 0 ? [[key, at]] : [];
    }),
  );
  return { kinds, colors, decorations };
}

export function hasHints(hints: DisplayRequestHints): boolean {
  return hints.kinds.length + hints.colors.length + hints.decorations.length > 0;
}
