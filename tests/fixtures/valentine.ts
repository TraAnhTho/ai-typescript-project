// docs/requirements.md「AI の機能」の入力の例（バレンタイン）。データはすべて架空。
// 単体テストと統合テストで使う。商品の id は、統合テストでは登録した行の id に置き換える。

export type ValentineProduct = {
  id: number;
  name: string;
  kind: string;
  color: string;
  season: string;
  illustrationNo: number;
};

const rows: [string, string, string, string][] = [
  ["ローズの香りキャンドル", "candle", "red", "winter"],
  ["バニラのガラスびんキャンドル", "candle", "cream", "all"],
  ["ハート形チョコの箱", "sweets", "wine_red", "winter"],
  ["ミルクチョコの小袋", "sweets", "brown", "winter"],
  ["ハートを持つくま", "plush", "pink", "winter"],
  ["白いうさぎ", "plush", "white", "all"],
  ["ペアマグカップ", "tableware", "light_pink", "all"],
  ["白い小皿", "tableware", "white", "all"],
  ["ローズのせっけん", "bath_soap", "pink", "winter"],
  ["メッセージカード", "stationery", "red", "winter"],
  ["金のラインのノート", "stationery", "gold", "all"],
  ["赤いリボンのギフトボックス", "gift_box", "red", "all"],
  ["薄ピンクの手さげ袋", "gift_box", "light_pink", "all"],
  ["薄紫のハンカチ", "towel", "light_purple", "all"],
];

export const VALENTINE_PRODUCTS: ValentineProduct[] = rows.map(
  ([name, kind, color, season], i) => ({
    id: i + 1,
    name,
    kind,
    color,
    season,
    illustrationNo: (i % 2) + 1,
  }),
);

// 入口の棚: 3 段、1 段に 4 区画、壁の区画 2、床の区画 2（全部で 16 区画）
export const VALENTINE_FIXTURE = {
  name: "入口の棚",
  kind: "shelf",
  tiers: 3,
  slotsPerTier: 4,
  wallSlots: 2,
  floorSlots: 2,
};
