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

// 置き場所（placements）の zone。wall は壁、tier は段、floor は床。
export const ZONE_KEYS = ["wall", "tier", "floor"] as const;
export type Zone = (typeof ZONE_KEYS)[number];

export const ZONES: Record<Zone, { label: string }> = {
  wall: { label: "壁" },
  tier: { label: "段" },
  floor: { label: "床" },
};

// 飾り（アプリに用意した 9 種類）。AI はキーだけを選び、位置と大きさはアプリが決める。
// 商品の一覧にはない、小さな置き物（ランプ、植物など）は、商品を置いていない空き区画に、アプリが置く。
export const DECORATION_KEYS = [
  "flowers",
  "shelf_liner",
  "table_runner",
  "string_lights",
  "lamp",
  "plant",
  "frame",
  "basket",
  "ribbon",
] as const;
export type DecorationKey = (typeof DECORATION_KEYS)[number];

export const DECORATIONS: Record<DecorationKey, { label: string; kinds: readonly FixtureKind[] }> =
  {
    flowers: { label: "花", kinds: ["shelf", "table", "window"] },
    shelf_liner: { label: "棚のしき紙", kinds: ["shelf", "window"] },
    table_runner: { label: "テーブルランナー", kinds: ["table"] },
    string_lights: { label: "ライト", kinds: ["shelf", "table", "window"] },
    lamp: { label: "小さなランプ", kinds: ["shelf", "table", "window"] },
    plant: { label: "小さな植物", kinds: ["shelf", "table", "window"] },
    frame: { label: "小さな写真立て", kinds: ["shelf", "table", "window"] },
    basket: { label: "かご", kinds: ["shelf", "table", "window"] },
    ribbon: { label: "リボン", kinds: ["shelf", "table", "window"] },
  };

// 空き区画に置く小さな置き物（商品ではない）
export const PROP_DECORATION_KEYS = ["lamp", "plant", "frame", "basket", "ribbon"] as const;
export type PropDecorationKey = (typeof PROP_DECORATION_KEYS)[number];

export const MAX_DECORATIONS = 6;
// AI が作る案の飾りの数の下限（保存した案や、直した案には、この下限を使わない）
export const MIN_GENERATED_DECORATIONS = 3;

// 主役の商品が、置く区画（段と床）のうち使う割合
export const MAIN_SHARE_MIN = 0.3;
export const MAIN_SHARE_MAX = 0.5;
export function decorationsAllowedFor(kind: string): DecorationKey[] {
  return DECORATION_KEYS.filter((key) =>
    (DECORATIONS[key].kinds as readonly string[]).includes(kind),
  );
}

export function decorationLabel(key: string): string {
  return DECORATIONS[key as DecorationKey]?.label ?? key;
}

// 主役にする商品（1〜3 件、必須）
export const MAX_FEATURED = 3;
export const FEATURED_REQUIRED_MESSAGE = "主役にする商品を 1〜3 件、選んでください";

export const MAX_PRODUCTS = 50;
export const MAX_FIXTURES = 20;
export const MAX_PLANS = 20;

// 陳列案（AI の出力と、画面の入力）の決まり
export const PLAN_COUNT = 3;
export const THEME_MAX = 30;
// 陳列の希望（任意の自由な文）。AI の文字の入力が長くなりすぎないように決める。
export const DISPLAY_REQUEST_MAX = 200;
export const CONCEPT_NAME_MAX = 30;
export const REASON_MAX = 200;
export const MAX_PLAN_COLORS = 3;

// 待ち時間（ミリ秒）。サーバーの時間切れ 110 秒（予定の値）は、画面の 120 秒より少し短い。
export const AI_SERVER_TIMEOUT_MS = 110_000;
export const GENERATE_SLOW_NOTICE_MS = 60_000;
export const GENERATE_CLIENT_TIMEOUT_MS = 120_000;

export const GENERATE_NEEDS_DATA_MESSAGE =
  "陳列計画を作るには、商品と陳列場所をそれぞれ 1 件以上登録してください";
export const GENERATE_TIMEOUT_MESSAGE = "AI の応答に時間がかかっています。もう一度お試しください。";
export const GENERATE_FAILURE_MESSAGE = "案を作れませんでした。もう一度お試しください。";
export const GENERATE_SLOW_MESSAGE = "もう少しお待ちください";

export const PRODUCT_LIMIT_MESSAGE = "商品は 50 件まで登録できます。";
export const FIXTURE_LIMIT_MESSAGE = "陳列場所は 20 件まで登録できます。";
export const PLAN_LIMIT_MESSAGE = "陳列計画は 20 件まで保存できます。";

// 保存した陳列計画で使われている陳列場所は、消せない・種類を変えられない・数を減らせない
export const FIXTURE_IN_USE_DELETE_MESSAGE =
  "この陳列場所は、保存した陳列計画で使われているので、削除できません。";
export const FIXTURE_IN_USE_KIND_MESSAGE =
  "この陳列場所は、保存した陳列計画で使われているので、種類を変えられません。";
export const FIXTURE_IN_USE_SHRINK_MESSAGE =
  "この陳列場所は、保存した陳列計画で使われているので、段や区画の数を減らせません。数を増やすことはできます。";

// 陳列計画の保存（タイトルとメモ）
export const PLAN_TITLE_MAX = 50;
export const PLAN_NOTE_MAX = 200;
export const PLAN_INVALID_MESSAGE =
  "選んだ案の内容が正しくありません。もう一度、案を作ってください。";
export const PLACEMENTS_INVALID_MESSAGE =
  "商品の置き場所が正しくありません。画面を開き直して、もう一度お試しください。";
export const UNSAVED_PLANS_MESSAGE = "保存していない案は消えます。移動しますか？";
export const NO_MAIN_PRODUCT_MESSAGE = "主役の商品なし";
export const PREVIEW_NOTICE =
  "プレビューは、完成のイメージを見るための参考です。実際の大きさ、明るさ、仕上がりと同じになるとは限りません。";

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
// イラスト（形）の名前。例: tableware の 2 は「小さなお皿」。AI に商品の形を伝えるために使う。
// 番号がないとき、種類が決まったものでないときは undefined。
export function illustrationLabel(kind: string, illustrationNo: number | undefined) {
  const names = PRODUCT_KINDS[kind as ProductKind]?.illustrations;
  if (!names || illustrationNo === undefined) return undefined;
  return names[illustrationNo === 2 ? 1 : 0];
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
