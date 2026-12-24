import {
  colorLabel,
  CONCEPT_NAME_MAX,
  decorationLabel,
  decorationsAllowedFor,
  MAX_DECORATIONS,
  MAX_PLAN_COLORS,
  MIN_GENERATED_DECORATIONS,
  PLAN_COUNT,
  productKindLabel,
  REASON_MAX,
  type ColorKey,
  type DecorationKey,
  type Zone,
} from "@/lib/catalog";
import { AiOutputError } from "@/lib/ai/errors";
import {
  hasHints,
  parseDisplayRequest,
  type DisplayRequestHints,
} from "@/lib/ai/mocks/display-request";
import { CHRISTMAS_SCENES, isChristmasTheme } from "@/lib/christmas-scenes";
import { themeMotif } from "@/lib/theme-scenes";
import {
  checkDecorationCount,
  checkFeatured,
  checkMainShare,
  checkPlan,
  checkWallProducts,
  mainShareRange,
  plansDiffer,
  slotKey,
  type GenerateInput,
  type GenerateProduct,
  type Placement,
  type Plan,
} from "@/lib/plan";

// AI_MOCK=true のときの 3 案。OpenAI を呼ばず、その回の商品と陳列場所の区画から、決まった作り方で作る。
// 同じ入力なら、いつも同じ結果。商品番号と区画は、いつも本物のデータに合う。
// 置くのは主役の商品だけ。主役の数は、段と床の区画の 30〜50%。作れないときは AiOutputError（502）。

// 床には、大きく見える商品だけを置く。
const FLOOR_KINDS = new Set(["plush", "gift_box"]);
const MAX_VARIANTS = 24;
const CLUSTER_MAX = 3;

type Row = { zone: Zone; tier?: number; count: number };
type Grid = Map<string, Placement>;

function rowsOf(input: GenerateInput): { tiers: Row[]; floor?: Row } {
  const { fixture } = input;
  return {
    tiers: Array.from({ length: fixture.tiers }, (_, t) => ({
      zone: "tier" as const,
      tier: t + 1,
      count: fixture.slotsPerTier,
    })),
    floor: fixture.floorSlots > 0 ? { zone: "floor", count: fixture.floorSlots } : undefined,
  };
}

function cellKey(row: Row, slot: number): string {
  return slotKey({ zone: row.zone, tier: row.tier, slot });
}

function isFree(grid: Grid, row: Row, slot: number): boolean {
  return slot >= 1 && slot <= row.count && !grid.has(cellKey(row, slot));
}

function put(grid: Grid, row: Row, slot: number, product: GenerateProduct) {
  grid.set(
    cellKey(row, slot),
    row.zone === "tier"
      ? { productId: product.id, zone: "tier", tier: row.tier, slot }
      : { productId: product.id, zone: row.zone, slot },
  );
}

function rotate<T>(list: T[], by: number): T[] {
  if (list.length === 0) return list;
  const n = ((by % list.length) + list.length) % list.length;
  return [...list.slice(n), ...list.slice(0, n)];
}

// 見つけやすい順の段。目の高さの真ん中の段、一番上、そこから近い順。
function visibleRows(tiers: Row[]): Row[] {
  const eye = Math.floor((tiers.length - 1) / 2);
  return tiers
    .map((row, i) => ({ row, i }))
    .sort((a, b) => Math.abs(a.i - eye) - Math.abs(b.i - eye) || a.i - b.i)
    .map(({ row }) => row);
}

function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join("");
}

const ZONE_RANK: Record<Zone, number> = { wall: 0, tier: 1, floor: 2 };

type Strategy = "cluster" | "side" | "steps";
const STRATEGIES: Strategy[] = ["cluster", "side", "steps"];

// 主役ごとに、置く数を決める（どの主役も 1 つ以上。数の差は 1 まで）。同じ商品は、続けて並べる。
function sequenceOf(featured: GenerateProduct[], count: number, shift: number): GenerateProduct[] {
  const base = Math.floor(count / featured.length);
  const extra = count % featured.length;
  return rotate(featured, shift).flatMap((product, i) =>
    Array.from({ length: base + (i < extra ? 1 : 0) }, () => product),
  );
}

// 続いた区画に、まとまりを置く。置く場所は、案ごとに変える（真ん中・片側・段ごとに左右交互）。
function placeRun(
  grid: Grid,
  row: Row,
  run: GenerateProduct[],
  style: number,
  variant: number,
  rowIndex: number,
): boolean {
  const room = row.count - run.length;
  if (room < 0) return false;
  const preferred =
    style === 0
      ? Math.floor(room / 2)
      : style === 1
        ? variant % 2 === 0
          ? room
          : 0
        : (rowIndex + variant) % 2 === 0
          ? 0
          : room;
  const starts = rotate(
    Array.from({ length: room + 1 }, (_, i) => i),
    preferred,
  );
  for (const start of starts) {
    if (!run.every((_, i) => isFree(grid, row, start + i + 1))) continue;
    run.forEach((product, i) => put(grid, row, start + i + 1, product));
    return true;
  }
  return false;
}

// 主役の列を、段に置く。1 つの段のまとまりは 3 個まで。入りきらないときは、段をいっぱいまで使う。
function arrange(
  input: GenerateInput,
  sequence: GenerateProduct[],
  style: number,
  variant: number,
): Grid | null {
  const { tiers, floor } = rowsOf(input);
  const grid: Grid = new Map();
  const rows = rotate(visibleRows(tiers), style === 2 ? variant + 1 : variant);
  const queue = [...sequence];
  for (const cap of [CLUSTER_MAX, Infinity]) {
    rows.forEach((row, rowIndex) => {
      if (queue.length === 0) return;
      const free = Array.from({ length: row.count }, (_, i) => i + 1).filter((s) =>
        isFree(grid, row, s),
      ).length;
      const size = Math.min(cap, free, queue.length);
      if (size === 0) return;
      const run = queue.splice(0, size);
      if (!placeRun(grid, row, run, style, variant, rowIndex)) queue.unshift(...run);
    });
  }
  if (queue.length > 0 && floor) {
    for (let slot = 1; slot <= floor.count && queue.length > 0; slot++) {
      if (!FLOOR_KINDS.has(queue[0].kind) || !isFree(grid, floor, slot)) continue;
      put(grid, floor, slot, queue.shift()!);
    }
  }
  return queue.length === 0 ? grid : null;
}
// 色を選んだときは、その色。おまかせのときは、置いた商品や背景から決めた色の前に、希望の色を足す。
function pickColors(
  input: GenerateInput,
  used: GenerateProduct[],
  style: number,
  wishedColors: readonly ColorKey[],
): ColorKey[] {
  if (input.colorPreference.mode === "pick") {
    return [...input.colorPreference.colors].slice(0, MAX_PLAN_COLORS);
  }
  return [...new Set([...wishedColors, ...baseColors(input, used, style)])].slice(
    0,
    MAX_PLAN_COLORS,
  );
}

function baseColors(input: GenerateInput, used: GenerateProduct[], style: number): ColorKey[] {
  if (isChristmasTheme(input.theme)) return [...CHRISTMAS_SCENES[style].colors];
  if (input.products.length === 1) {
    const accents = /バレンタイン|valentine/i.test(input.theme)
      ? (["pink", "light_pink", "cream"] as const)
      : (["cream", "gold", "light_gray"] as const);
    return [...new Set([accents[style], used[0].color as ColorKey])];
  }
  const counts = new Map<string, number>();
  for (const p of used) counts.set(p.color, (counts.get(p.color) ?? 0) + 1);
  const ranked = [...counts.entries()]
    .map(([color, n], order) => ({ color, n, order }))
    .sort((a, b) => b.n - a.n || a.order - b.order)
    .slice(0, MAX_PLAN_COLORS)
    .map((c) => c.color as ColorKey);
  return ranked.length > 0 ? ranked : ["cream"];
}

const TITLES: Record<Strategy, string> = {
  cluster: "まとまりで見せる案",
  side: "片側に寄せた案",
  steps: "段差を使った案",
};

// 飾りは、案ごとに組み合わせを変える。陳列の希望の飾りを先に入れ、足りなければ、使える飾りで 3 個にそろえる。
function decorationsFor(
  input: GenerateInput,
  style: number,
  wished: readonly DecorationKey[],
): DecorationKey[] {
  const mat: DecorationKey = input.fixture.kind === "table" ? "table_runner" : "shelf_liner";
  const choices: DecorationKey[][] = [
    [mat, "flowers", "lamp", "plant"],
    [mat, "string_lights", "frame", "basket", "ribbon"],
    ["flowers", "string_lights", "plant", "lamp", "ribbon"],
  ];
  const allowed = decorationsAllowedFor(input.fixture.kind);
  const pool = [...new Set([...wished, ...choices[style], ...allowed])].filter((key) =>
    allowed.includes(key),
  );
  const own = [...new Set([...wished, ...choices[style]])].filter((key) => allowed.includes(key));
  const picked = own.length >= MIN_GENERATED_DECORATIONS ? own : pool;
  return picked.slice(0, MAX_DECORATIONS);
}

function toPlan(
  input: GenerateInput,
  grid: Grid,
  main: GenerateProduct,
  style: number,
  hints: DisplayRequestHints,
): Plan {
  const strategy = STRATEGIES[style];
  const christmasScene = isChristmasTheme(input.theme) ? CHRISTMAS_SCENES[style] : undefined;
  const placements = [...grid.values()].sort(
    (a, b) =>
      ZONE_RANK[a.zone] - ZONE_RANK[b.zone] || (a.tier ?? 0) - (b.tier ?? 0) || a.slot - b.slot,
  );
  const byId = new Map(input.products.map((p) => [p.id, p]));
  const used = placements.map((p) => byId.get(p.productId)!);
  const decorations = decorationsFor(input, style, hints.decorations);

  const how: Record<Strategy, string> = {
    cluster: "主役を同じ段のとなりにまとめて、ひとまとまりを作りました。",
    side: "主役を片側に寄せ、反対側に余白と飾りの置き場所を残しました。",
    steps: "主役を段ごとに分けて置き、高さに変化をつけました。",
  };
  const sceneMotif = themeMotif(input.theme, style);
  const motif = sceneMotif ? `${sceneMotif}を背景に使います。` : "";
  const wish = hasHints(hints)
    ? `陳列の希望（${[
        ...hints.kinds.map(productKindLabel),
        ...hints.colors.map(colorLabel),
        ...hints.decorations.map(decorationLabel),
      ].join("・")}）を取り入れました。`
    : "";
  const reason = clip(
    `${clip(main.name, 20)}を主役に、全部で ${placements.length} 個を置きます。${motif}${wish}${how[strategy]}`,
    REASON_MAX,
  );

  return {
    conceptName:
      christmasScene?.name ??
      clip(`${clip(input.theme, 12)}の${TITLES[strategy]}`, CONCEPT_NAME_MAX),
    colors: pickColors(input, used, style, hints.colors),
    mainProductId: main.id,
    placements,
    decorations,
    reason,
  };
}

export function mockGeneratePlans(input: GenerateInput): Plan[] {
  if (input.products.length === 0) throw new AiOutputError("モック: 商品がありません");
  const ctx = {
    productIds: new Set(input.products.map((p) => p.id)),
    fixture: input.fixture,
  };
  const featured = input.featuredProductIds.flatMap((id) =>
    input.products.filter((p) => p.id === id),
  );
  if (featured.length === 0 || featured.length !== input.featuredProductIds.length) {
    throw new AiOutputError("モック: 主役の商品がありません");
  }
  // 陳列の希望: おまかせのときの色と、この陳列場所で使える飾りだけを、取り入れる。
  // 主役ではない商品は置かないので、希望の種類は使わない。
  const raw = parseDisplayRequest(input.displayRequest);
  const allowedDecorations = decorationsAllowedFor(input.fixture.kind);
  const hints: DisplayRequestHints = {
    kinds: [],
    colors: input.colorPreference.mode === "auto" ? raw.colors.slice(0, MAX_PLAN_COLORS) : [],
    decorations: raw.decorations
      .filter((key) => allowedDecorations.includes(key))
      .slice(0, MAX_DECORATIONS),
  };

  const share = mainShareRange(input.fixture, featured.length);
  const plans: Plan[] = [];
  for (let i = 0; i < PLAN_COUNT; i++) {
    let chosen: Plan | undefined;
    for (let variant = 0; variant < MAX_VARIANTS && !chosen; variant++) {
      const count = share.min + ((i + variant) % (share.max - share.min + 1));
      const grid = arrange(input, sequenceOf(featured, count, i + variant), i, variant);
      if (!grid) continue;
      const candidate = toPlan(input, grid, featured[i % featured.length], i, hints);
      if (
        checkPlan(candidate, ctx).length ||
        checkFeatured(candidate, input.featuredProductIds).length ||
        checkMainShare(candidate, input.featuredProductIds, input.fixture).length ||
        checkDecorationCount(candidate).length ||
        checkWallProducts(candidate, input.products).length
      ) {
        continue;
      }
      if (plans.some((p) => !plansDiffer(p, candidate))) continue;
      chosen = candidate;
    }
    if (!chosen) {
      throw new AiOutputError(`モック: 異なる ${PLAN_COUNT} 案を作れません（案 ${i + 1}）`);
    }
    plans.push(chosen);
  }
  return plans;
}
