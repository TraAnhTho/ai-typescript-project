import {
  colorLabel,
  CONCEPT_NAME_MAX,
  decorationLabel,
  decorationsAllowedFor,
  MAX_DECORATIONS,
  MAX_PLAN_COLORS,
  PLAN_COUNT,
  PRODUCT_KIND_KEYS,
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
  checkFeatured,
  checkPlan,
  isWallProduct,
  isWideShelf,
  plansDiffer,
  regenerationDecorations,
  repeatsOccupiedSlots,
  slotKey,
  type GenerateInput,
  type GenerateProduct,
  type Placement,
  type Plan,
} from "@/lib/plan";

// AI_MOCK=true のときの 3 案。OpenAI を呼ばず、その回の商品と陳列場所の区画から、決まった作り方で作る。
// 同じ入力なら、いつも同じ結果。商品番号と区画は、いつも本物のデータに合う。
// 3 つの作り方（まとまり・高さのリズム・ゆとり）は、置き方がちがう。作れないときは AiOutputError（502）。

const TALL_KINDS = new Set(["candle", "plush", "gift_box", "bath_soap"]);
// 床には、大きく見える商品だけを置く。
const FLOOR_KINDS = new Set(["plush", "gift_box"]);
const MAX_VARIANTS = 24;
const FILL = { cluster: 0.65 };

type Row = { zone: Zone; tier?: number; count: number };
type Grid = Map<string, Placement>;
type Group = { kind: string; items: GenerateProduct[] };
type Ctx = { grid: Grid; used: Set<number> };

function rowsOf(input: GenerateInput): { wall?: Row; tiers: Row[]; floor?: Row } {
  const { fixture } = input;
  return {
    wall: fixture.wallSlots > 0 ? { zone: "wall", count: fixture.wallSlots } : undefined,
    tiers: Array.from({ length: fixture.tiers }, (_, t) => ({
      zone: "tier" as const,
      tier: t + 1,
      count: fixture.slotsPerTier,
    })),
    floor: fixture.floorSlots > 0 ? { zone: "floor", count: fixture.floorSlots } : undefined,
  };
}

function newCtx(): Ctx {
  return { grid: new Map(), used: new Set() };
}

function cellKey(row: Row, slot: number): string {
  return slotKey({ zone: row.zone, tier: row.tier, slot });
}

function isFree(c: Ctx, row: Row, slot: number): boolean {
  return slot >= 1 && slot <= row.count && !c.grid.has(cellKey(row, slot));
}

function place(c: Ctx, row: Row, slot: number, product: GenerateProduct, repeat = false): boolean {
  if (!isFree(c, row, slot) || (!repeat && c.used.has(product.id))) return false;
  const placement: Placement =
    row.zone === "tier"
      ? { productId: product.id, zone: "tier", tier: row.tier, slot }
      : { productId: product.id, zone: row.zone, slot };
  c.grid.set(cellKey(row, slot), placement);
  c.used.add(product.id);
  return true;
}

function available(c: Ctx, list: GenerateProduct[]): GenerateProduct[] {
  return list.filter((p) => !c.used.has(p.id));
}

function groupsOf(products: GenerateProduct[]): Group[] {
  const rankOf = (kind: string) => {
    const i = (PRODUCT_KIND_KEYS as readonly string[]).indexOf(kind);
    return i < 0 ? PRODUCT_KIND_KEYS.length : i;
  };
  const sorted = [...products].sort((a, b) => rankOf(a.kind) - rankOf(b.kind) || a.id - b.id);
  const groups: Group[] = [];
  for (const p of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.kind === p.kind) last.items.push(p);
    else groups.push({ kind: p.kind, items: [p] });
  }
  return groups;
}

function rotate<T>(list: T[], by: number): T[] {
  if (list.length === 0) return list;
  const n = ((by % list.length) + list.length) % list.length;
  return [...list.slice(n), ...list.slice(0, n)];
}

// 見つけやすい順の段。目の高さの真ん中の段、一番上、そこから近い順。案 2 だけ、一番上を先にする。
function visibleRows(tiers: Row[], style: number): Row[] {
  const eye = Math.floor((tiers.length - 1) / 2);
  const order = tiers
    .map((row, i) => ({ row, i }))
    .sort((a, b) => Math.abs(a.i - eye) - Math.abs(b.i - eye) || a.i - b.i)
    .map(({ row }) => row);
  if (style === 1 && order.length > 1) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join("");
}

const ZONE_RANK: Record<Zone, number> = { wall: 0, tier: 1, floor: 2 };

type Strategy = "cluster" | "rhythm" | "airy";
const STRATEGIES: Strategy[] = ["cluster", "rhythm", "airy"];

// 主役を先に置き、続いた区画にまとまりを作る。登録商品が複数あり、同じ種類の別の商品がなければ主役を 2 つ並べる。
function placeFeatured(
  c: Ctx,
  input: GenerateInput,
  featured: GenerateProduct[],
  style: number,
  variant: number,
) {
  const { tiers, wall, floor } = rowsOf(input);
  const rows = rotate(visibleRows(tiers, style), variant);
  const clustered = new Set<number>();
  for (const hero of rotate(featured, style)) {
    if (c.used.has(hero.id)) continue;
    const partners = featured.filter((item) => item.id !== hero.id && item.kind === hero.kind);
    const siblings = input.products.filter(
      (item) =>
        item.kind === hero.kind &&
        item.id !== hero.id &&
        !input.featuredProductIds.includes(item.id),
    );
    const group = available(c, [hero, ...partners, ...rotate(siblings, style + variant)]);
    const repeatHero = group.length === 1 && input.products.length > 1;
    if (repeatHero) group.push(hero);

    featuredGroup: for (
      let length = Math.min(style === 1 ? 3 : 2, group.length);
      length >= 1;
      length--
    ) {
      const members = group.slice(0, length);
      const scans = [
        ...rows.filter((row) => !clustered.has(row.tier!)),
        ...rows.filter((row) => clustered.has(row.tier!)),
      ];
      for (const row of scans) {
        const count = row.count - length + 1;
        if (count < 1) continue;
        // 主役がもう 1 件あるときは、置く場所を残す。
        const remaining = featured.filter(
          (item) => !c.used.has(item.id) && !members.includes(item),
        ).length;
        if (length > 1 && tiers.length * row.count - c.grid.size - length < remaining) continue;
        const first = [Math.ceil(count / 2), count, 1][style];
        const starts = rotate(
          Array.from({ length: count }, (_, i) => i + 1),
          first - 1 + Math.floor(variant / tiers.length),
        );
        for (const slot of starts) {
          if (!members.every((_, i) => isFree(c, row, slot + i))) continue;
          const ordered = style === 1 ? [...members.slice(1), hero] : members;
          ordered.forEach((item, i) => place(c, row, slot + i, item, repeatHero));
          clustered.add(row.tier!);
          break featuredGroup;
        }
      }
    }
    if (!c.used.has(hero.id) && wall && isWallProduct(hero)) {
      for (let slot = 1; slot <= wall.count; slot++) if (place(c, wall, slot, hero)) break;
    }
    if (!c.used.has(hero.id) && floor && FLOOR_KINDS.has(hero.kind)) {
      for (let slot = 1; slot <= floor.count; slot++) if (place(c, floor, slot, hero)) break;
    }
  }
}

// 商品が少ない案では、棚板の空きに、脇役も 1 組だけ並べる。
function pairSupport(c: Ctx, input: GenerateInput, support: GenerateProduct[]) {
  if (input.products.length > 3) return;
  const { tiers } = rowsOf(input);
  for (const product of support) {
    const placed = [...c.grid.values()].find(
      (p) => p.productId === product.id && p.zone === "tier",
    );
    if (!placed?.tier) continue;
    const row = tiers[placed.tier - 1];
    const occupied = [...c.grid.values()].filter((p) => p.zone === "tier" && p.tier === row.tier);
    if (occupied.length >= row.count - 1) continue;
    const neighbor = [placed.slot + 1, placed.slot - 1].find((slot) => isFree(c, row, slot));
    if (neighbor !== undefined && place(c, row, neighbor, product, true)) return;
  }
}

// 陳列の希望で挙げられた種類の商品を、真ん中に近い、続いた空き区画に、2 個までのまとまりで置く。
function placeWished(
  c: Ctx,
  input: GenerateInput,
  support: GenerateProduct[],
  kinds: readonly string[],
) {
  const rows = visibleRows(rowsOf(input).tiers, 0);
  for (const kind of kinds) {
    const items = available(
      c,
      support.filter((item) => item.kind === kind),
    ).slice(0, 2);
    for (let size = items.length; size >= 1; size--) {
      let best: { row: Row; slot: number; gap: number } | undefined;
      for (const row of rows) {
        for (let slot = 1; slot + size - 1 <= row.count; slot++) {
          if (!items.slice(0, size).every((_, i) => isFree(c, row, slot + i))) continue;
          const gap = Math.abs(slot + (size - 1) / 2 - (row.count + 1) / 2);
          if (!best || gap < best.gap) best = { row, slot, gap };
        }
      }
      if (!best) continue;
      const spot = best;
      items.slice(0, size).forEach((item, i) => place(c, spot.row, spot.slot + i, item));
      break;
    }
  }
}

// 脇役の同じ商品が、主役より多くならないようにする（主役が目立つように）。
// 主役の同じ商品の置いた数（少ないほう。1 以上）を上限にして、脇役の多い分を、あとの区画から外す。
// 床の 1 個は数えない（床の大きな商品は、棚とは別の見どころ）。
function limitSupportCopies(c: Ctx, featuredIds: readonly number[]) {
  const copies = (id: number, zones?: Zone[]) =>
    [...c.grid.values()].filter((p) => p.productId === id && (!zones || zones.includes(p.zone)));
  const cap = Math.max(1, Math.min(...featuredIds.map((id) => copies(id).length)));
  const supportIds = new Set(
    [...c.grid.values()].map((p) => p.productId).filter((id) => !featuredIds.includes(id)),
  );
  for (const id of supportIds) {
    const placed = copies(id, ["wall", "tier"]).sort(
      (a, b) =>
        ZONE_RANK[a.zone] - ZONE_RANK[b.zone] || (a.tier ?? 0) - (b.tier ?? 0) || a.slot - b.slot,
    );
    for (const extra of placed.slice(cap)) c.grid.delete(slotKey(extra));
  }
}

// 同じ種類の商品を、2 つまでのまとまりにして並べる。まとまりの間に、空きを 1 つ入れる。
function fillGroups(c: Ctx, row: Row, groups: Group[], budget: { left: number }) {
  let slot = 1;
  for (const g of groups) {
    let n = 0;
    for (const p of available(c, g.items)) {
      if (n >= 2 || budget.left <= 0) break;
      while (slot <= row.count && !isFree(c, row, slot)) slot++;
      if (slot > row.count) return;
      if (place(c, row, slot, p)) {
        budget.left--;
        n++;
        slot++;
      }
    }
    if (n > 0) slot++;
  }
}

// 壁は、かけられる商品があるときだけ使う。1 つおきに置いて、空きを残す。
function hangOnWall(
  c: Ctx,
  wall: Row | undefined,
  products: GenerateProduct[],
  offset: number,
  limit = Infinity,
  start = 1,
) {
  if (!wall) return;
  let slot = start;
  let count = 0;
  for (const p of rotate(products.filter(isWallProduct), offset)) {
    if (slot > wall.count || count >= limit) break;
    if (place(c, wall, slot, p)) count++;
    slot += 2;
  }
}

// 床は、大きく見える商品があるときだけ、1 つ置く。
function standOnFloor(c: Ctx, floor: Row | undefined, products: GenerateProduct[]) {
  if (!floor) return;
  const [p] = available(
    c,
    products.filter((x) => FLOOR_KINDS.has(x.kind)),
  );
  if (p) place(c, floor, 1, p);
}

// 広い棚では、主役のまとまりとは別に、空いている段にも商品をペアで置く。
function fillWideShelf(c: Ctx, input: GenerateInput, style: number, variant: number) {
  const { tiers, wall, floor } = rowsOf(input);
  const supporting = input.products.filter(
    (product) => !input.featuredProductIds.includes(product.id),
  );
  const products = [
    ...rotate(supporting, style + variant),
    ...input.products.filter((product) => input.featuredProductIds.includes(product.id)),
  ];
  const count = (id: number) => [...c.grid.values()].filter((item) => item.productId === id).length;
  hangOnWall(c, wall, supporting, style + variant);

  for (const [i, row] of tiers.entries()) {
    if ([...c.grid.values()].some((item) => item.zone === "tier" && item.tier === row.tier))
      continue;
    const product = available(c, products)[0] ?? products.find((item) => count(item.id) < 2);
    if (!product) break;
    const start =
      style === 0 ? Math.floor(row.count / 2) : (i + style) % 2 === 0 ? 1 : row.count - 1;
    const size = 2 - count(product.id);
    for (let offset = 0; offset < size; offset++) place(c, row, start + offset, product, true);
  }

  if (floor) {
    const product = products.find((item) => FLOOR_KINDS.has(item.kind) && count(item.id) < 3);
    if (product) place(c, floor, (style % floor.count) + 1, product, true);
  }
}

// A: まとまり。段ごとに、ほかの商品もとなりに置く。
function buildCluster(c: Ctx, input: GenerateInput, support: GenerateProduct[], variant: number) {
  const { wall, tiers, floor } = rowsOf(input);
  const groups = rotate(groupsOf(support), variant);
  const target = Math.max(1, Math.floor(tiers.length * input.fixture.slotsPerTier * FILL.cluster));
  const perTier = Math.ceil(target / tiers.length);
  tiers.forEach((row, t) => {
    const already = [...c.grid.values()].filter((p) => p.zone === "tier" && p.tier === row.tier);
    fillGroups(c, row, rotate(groups, t), { left: perTier - already.length });
  });
  hangOnWall(c, wall, support, variant);
  standOnFloor(c, floor, support);
}

// B: 高さのリズム。背の高い商品と低い商品を、となりどうしで交互に置き、3 区画に 1 つは空ける。
function buildRhythm(c: Ctx, input: GenerateInput, support: GenerateProduct[], variant: number) {
  const { wall, tiers, floor } = rowsOf(input);
  const sorted = groupsOf(support).flatMap((g) => g.items);
  const tall = sorted.filter((p) => TALL_KINDS.has(p.kind));
  const short = sorted.filter((p) => !TALL_KINDS.has(p.kind));
  tiers.forEach((row, r) => {
    const order = (r + variant) % 2 === 0 ? [tall, short] : [short, tall];
    const free =
      row.count -
      [...c.grid.values()].filter((p) => p.zone === "tier" && p.tier === row.tier).length;
    let remaining = row.count >= 4 ? free - 1 : free;
    for (let i = 0; i < row.count && remaining > 0; i++) {
      if (i % 3 === 2 || !isFree(c, row, i + 1)) continue;
      const [p] = available(c, order[i % 3]);
      if (p && place(c, row, i + 1, p)) remaining--;
    }
  });
  hangOnWall(c, wall, support, variant);
  standOnFloor(c, floor, tall);
}

// C: ゆとり。キャンドル（なければ、はじめの種類）を主役にして、置く商品を少なくし、空きを多くする。
function buildAiry(c: Ctx, input: GenerateInput, support: GenerateProduct[], variant: number) {
  const { wall, tiers } = rowsOf(input);
  const [accent] = available(c, rotate(support, variant));
  const row = tiers[variant % tiers.length];
  if (accent) place(c, row, row.count, accent);
  hangOnWall(c, wall, support, variant, 1, wall ? 1 + (variant % wall.count) : 1);
}

const BUILDERS = [buildCluster, buildRhythm, buildAiry];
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
  rhythm: "高さのリズムの案",
  airy: "ゆとりのある案",
};

function toPlan(
  input: GenerateInput,
  grid: Grid,
  main: GenerateProduct,
  style: number,
  hints: DisplayRequestHints,
  requestedDecorations?: DecorationKey[],
): Plan {
  const strategy = STRATEGIES[style];
  const christmasScene = isChristmasTheme(input.theme) ? CHRISTMAS_SCENES[style] : undefined;
  const placements = [...grid.values()].sort(
    (a, b) =>
      ZONE_RANK[a.zone] - ZONE_RANK[b.zone] || (a.tier ?? 0) - (b.tier ?? 0) || a.slot - b.slot,
  );
  const byId = new Map(input.products.map((p) => [p.id, p]));
  const used = placements.map((p) => byId.get(p.productId)!);
  const mat = input.fixture.kind === "table" ? "table_runner" : "shelf_liner";
  const choices: DecorationKey[][] =
    input.products.length === 1 && !christmasScene
      ? [["flowers"], ["string_lights"], [mat]]
      : [
          ["flowers", mat],
          [mat, "string_lights"],
          ["flowers", mat, "string_lights"],
        ];
  const allowed = decorationsAllowedFor(input.fixture.kind);

  const decorations =
    requestedDecorations ??
    [
      ...new Set([...hints.decorations, ...choices[style].filter((key) => allowed.includes(key))]),
    ].slice(0, MAX_DECORATIONS);

  const how: Record<Strategy, string> = {
    cluster: "同じ種類の商品をとなりにまとめて、ひとまとまりを作りました。",
    rhythm: "商品の高さやまとまりの位置に変化をつけました。",
    airy: "まとまりの横に余白を残し、商品を見やすくしました。",
  };
  const arrangement =
    placements.length === 1
      ? "周りを空けて、主役が目に入りやすくなるようにしました。"
      : how[strategy];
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
    `${clip(main.name, 20)}を主役にします。${motif}${wish}${arrangement}`,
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

// 空のお皿（マグカップ・食器のイラスト 2 の小皿）。何ものせていないので、コンセプトに役がなければ置かない。
function isIdlePlate(item: GenerateProduct): boolean {
  return item.kind === "tableware" && item.illustrationNo === 2;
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
  // 陳列の希望: 登録にある種類、おまかせのときの色、この陳列場所で使える飾りだけを、取り入れる。
  const raw = parseDisplayRequest(input.displayRequest);
  const present = new Set(input.products.map((item) => item.kind));
  const allowedDecorations = decorationsAllowedFor(input.fixture.kind);
  const hints: DisplayRequestHints = {
    kinds: raw.kinds.filter((kind) => present.has(kind)),
    colors: input.colorPreference.mode === "auto" ? raw.colors.slice(0, MAX_PLAN_COLORS) : [],
    decorations: raw.decorations
      .filter((key) => allowedDecorations.includes(key))
      .slice(0, MAX_DECORATIONS),
  };

  const build = (scoped: GenerateInput): Plan[] => {
    const heroKinds = new Set(featured.map((item) => item.kind));
    const support = scoped.products.filter((item) => !heroKinds.has(item.kind));
    const plans: Plan[] = [];
    const prior = scoped.regeneration;
    const previousSlots = prior?.previousRuns.flat().map((plan) => plan.slots) ?? [];
    const decor = regenerationDecorations(scoped);
    const offset =
      prior?.direction === "right" ? 2 : prior?.direction === "center" ? 3 : prior ? 1 : 0;
    for (let i = 0; i < PLAN_COUNT; i++) {
      let chosen: Plan | undefined;
      let fallback: Plan | undefined;
      for (let step = 0; step < MAX_VARIANTS && !chosen; step++) {
        const variant = (step + offset) % MAX_VARIANTS;
        const c = newCtx();
        placeFeatured(c, scoped, featured, i, variant);
        if (!featured.every((item) => c.used.has(item.id))) continue;
        placeWished(c, scoped, support, hints.kinds);
        if (
          isWideShelf(scoped.fixture) &&
          scoped.products.length >= 2 &&
          scoped.products.length <= 6
        ) {
          fillWideShelf(c, scoped, i, variant);
        } else {
          BUILDERS[i](c, scoped, support, variant);
          if (i < 2) pairSupport(c, scoped, support);
        }
        limitSupportCopies(c, input.featuredProductIds);
        const candidate = toPlan(
          scoped,
          c.grid,
          featured[i % featured.length],
          i,
          hints,
          decor?.[i],
        );
        if (
          checkPlan(candidate, ctx).length ||
          checkFeatured(candidate, input.featuredProductIds).length
        )
          continue;
        if (plans.some((p) => !plansDiffer(p, candidate))) continue;
        if (repeatsOccupiedSlots(candidate, previousSlots)) {
          fallback ??= candidate;
          continue;
        }
        chosen = candidate;
      }
      chosen ??= fallback;
      if (!chosen) {
        if (prior) return build({ ...scoped, regeneration: undefined });
        throw new AiOutputError(`モック: 異なる ${PLAN_COUNT} 案を作れません（案 ${i + 1}）`);
      }
      plans.push(chosen);
    }
    return plans;
  };

  // 脇役の空のお皿は、役がないので、はじめから外す。外すと 3 案を作れないときだけ、外さずに作る。
  const keep = (item: GenerateProduct) =>
    !isIdlePlate(item) ||
    input.featuredProductIds.includes(item.id) ||
    hints.kinds.includes("tableware");
  const pool = input.products.filter(keep);
  if (pool.length === input.products.length) return build(input);
  try {
    return build({ ...input, products: pool });
  } catch (error) {
    if (!(error instanceof AiOutputError)) throw error;
    return build(input);
  }
}
