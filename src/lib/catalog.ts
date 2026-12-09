// 決まった値（キー）と日本語の名前を、ここに 1 回だけ書く。
// フォーム、zod、API の検査、AI のプロンプト、モックは、すべてここから読む。
// 保存するのは英語のキー。日本語の名前は、画面の表示だけで使う。

export const PRODUCT_KIND_KEYS = [
  "candle",
  "bath_soap",
  "sweets",
  "plush",
  "tableware",
  "towel",
  "stationery",
  "gift_box",
] as const;
export type ProductKind = (typeof PRODUCT_KIND_KEYS)[number];

export const PRODUCT_KINDS: Record<
  ProductKind,
  { label: string; illustrations: readonly [string, string] }
> = {
  candle: { label: "キャンドル", illustrations: ["背の高いろうそく", "ガラスのびんのろうそく"] },
  bath_soap: { label: "バス・ソープ", illustrations: ["せっけん", "ボトル"] },
  sweets: { label: "チョコ・お菓子", illustrations: ["チョコレートの箱", "お菓子の袋"] },
  plush: { label: "ぬいぐるみ", illustrations: ["くま", "うさぎ"] },
  tableware: { label: "マグカップ・食器", illustrations: ["マグカップ", "小さなお皿"] },
  towel: { label: "タオル・ハンカチ", illustrations: ["たたんだタオル", "ハンカチ"] },
  stationery: { label: "カード・文房具", illustrations: ["カード", "ノート"] },
  gift_box: { label: "ギフトボックス", illustrations: ["リボンつきの箱", "手さげ袋"] },
};

export const COLOR_KEYS = [
  "red",
  "wine_red",
  "pink",
  "light_pink",
  "orange",
  "yellow",
  "cream",
  "yellow_green",
  "green",
  "dark_green",
  "teal",
  "light_blue",
  "blue",
  "navy",
  "purple",
  "light_purple",
  "brown",
  "beige",
  "white",
  "light_gray",
  "gray",
  "black",
  "gold",
  "silver",
] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

// hex は、見本の丸とイラストの色づけに使う表示用の色
export const COLORS: Record<ColorKey, { label: string; hex: string }> = {
  red: { label: "赤", hex: "#D32F2F" },
  wine_red: { label: "ワインレッド", hex: "#7B1E3A" },
  pink: { label: "ピンク", hex: "#F06292" },
  light_pink: { label: "薄ピンク", hex: "#F8C8D8" },
  orange: { label: "オレンジ", hex: "#F28C28" },
  yellow: { label: "黄", hex: "#F6D743" },
  cream: { label: "クリーム", hex: "#FFF1C7" },
  yellow_green: { label: "黄緑", hex: "#9BC53D" },
  green: { label: "緑", hex: "#3FA34D" },
  dark_green: { label: "深緑", hex: "#1F5F3A" },
  teal: { label: "青緑", hex: "#1E9C96" },
  light_blue: { label: "水色", hex: "#8FD0EA" },
  blue: { label: "青", hex: "#2F6FD0" },
  navy: { label: "紺", hex: "#1F2F5F" },
  purple: { label: "紫", hex: "#7B3FA0" },
  light_purple: { label: "薄紫", hex: "#C9B1E8" },
  brown: { label: "茶", hex: "#7A4A2B" },
  beige: { label: "ベージュ", hex: "#DCC6A0" },
  white: { label: "白", hex: "#FFFFFF" },
  light_gray: { label: "薄灰", hex: "#D9D9D9" },
  gray: { label: "灰", hex: "#8A8A8A" },
  black: { label: "黒", hex: "#222222" },
  gold: { label: "金", hex: "#D4AF37" },
  silver: { label: "銀", hex: "#BFC5CC" },
};

export const SEASON_KEYS = ["spring", "summer", "autumn", "winter", "all"] as const;
export type SeasonKey = (typeof SEASON_KEYS)[number];

export const SEASONS: Record<SeasonKey, { label: string }> = {
  spring: { label: "春" },
  summer: { label: "夏" },
  autumn: { label: "秋" },
  winter: { label: "冬" },
  all: { label: "通年" },
};

export const FIXTURE_KIND_KEYS = ["shelf", "table", "window"] as const;
export type FixtureKind = (typeof FIXTURE_KIND_KEYS)[number];

type Range = { min: number; max: number };

// 段の数・1 段の区画の数は、種類で範囲が変わる。壁と床の区画は、どの種類も 0〜4。
export const FIXTURE_KINDS: Record<
  FixtureKind,
  { label: string; tiers: Range; slotsPerTier: Range }
> = {
  shelf: { label: "棚", tiers: { min: 1, max: 5 }, slotsPerTier: { min: 1, max: 6 } },
  table: { label: "テーブル", tiers: { min: 1, max: 1 }, slotsPerTier: { min: 1, max: 8 } },
  window: { label: "窓際", tiers: { min: 1, max: 2 }, slotsPerTier: { min: 1, max: 6 } },
};

export const EDGE_SLOTS: Range = { min: 0, max: 4 };

export const MAX_PRODUCTS = 50;
export const MAX_FIXTURES = 20;

export const PRODUCT_LIMIT_MESSAGE = "商品は 50 件まで登録できます。";
export const FIXTURE_LIMIT_MESSAGE = "陳列場所は 20 件まで登録できます。";

export const PRODUCT_NAME_MAX = 30;
export const PRODUCT_NOTE_MAX = 200;
export const FIXTURE_NAME_MAX = 30;
export const FIXTURE_NOTE_MAX = 100;

export function clamp(value: number, range: Range): number {
  return Math.min(range.max, Math.max(range.min, value));
}

// 名前の表示用。決まったキー以外が入っていても、画面は止まらない（キーをそのまま出す）。
export function productKindLabel(key: string): string {
  return PRODUCT_KINDS[key as ProductKind]?.label ?? key;
}
export function colorLabel(key: string): string {
  return COLORS[key as ColorKey]?.label ?? key;
}
export function seasonLabel(key: string): string {
  return SEASONS[key as SeasonKey]?.label ?? key;
}
export function fixtureKindLabel(key: string): string {
  return FIXTURE_KINDS[key as FixtureKind]?.label ?? key;
}
