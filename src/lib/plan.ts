import { z } from "zod";
import {
  COLOR_KEYS,
  CONCEPT_NAME_MAX,
  DECORATION_KEYS,
  decorationsAllowedFor,
  illustrationLabel,
  MAX_DECORATIONS,
  MAX_PLAN_COLORS,
  PLAN_COUNT,
  productKindLabel,
  REASON_MAX,
  ZONE_KEYS,
  type DecorationKey,
  type SeasonKey,
} from "@/lib/catalog";
import type { ColorPreference, Regeneration } from "@/lib/validation";

// 陳列案（1 案）の形と、出力の検査（docs/design.md「出力の検査」）。
// 1 案ごとの検査（3〜11）は、生成（3 案それぞれ）と保存（選んだ 1 案）で同じ関数を使う。
// 3 案全体の検査（1・2）と、主役の商品の検査（12・13）、壁の商品の検査（14）は、生成だけ。

export const placementSchema = z.object({
  productId: z.number().int(),
  zone: z.enum(ZONE_KEYS),
  tier: z.number().int().optional(),
  slot: z.number().int(),
});
export type Placement = z.infer<typeof placementSchema>;

export const planSchema = z.object({
  conceptName: z.string(),
  colors: z.array(z.enum(COLOR_KEYS)),
  mainProductId: z.number().int(),
  placements: z.array(placementSchema),
  decorations: z.array(z.enum(DECORATION_KEYS)),
  reason: z.string(),
});
export type Plan = z.infer<typeof planSchema>;

export type FixtureShape = {
  tiers: number;
  slotsPerTier: number;
  wallSlots: number;
  floorSlots: number;
};

export function isWideShelf(fixture: FixtureShape & { kind: string }): boolean {
  return fixture.kind === "shelf" && fixture.tiers >= 3 && fixture.slotsPerTier >= 4;
}

export type GenerateProduct = {
  id: number;
  name: string;
  kind: string;
  color: string;
  season: string;
  illustrationNo?: number;
};

export function isWallProduct(product: GenerateProduct): boolean {
  return (
    (product.kind === "stationery" && product.illustrationNo !== 2) ||
    (product.kind === "gift_box" && product.illustrationNo === 2)
  );
}

// 陳列案を作る処理（AI もモックも）が受け取るもの
export type GenerateInput = {
  theme: string;
  season: SeasonKey;
  colorPreference: ColorPreference;
  fixture: FixtureShape & { name: string; kind: string };
  products: GenerateProduct[];
  // スタッフが選んだ主役の商品（1〜2 件）。3 案のすべてに置く。
  featuredProductIds: number[];
  // スタッフの陳列の希望（任意の自由な文）。ない（または空）ときは undefined。
  displayRequest?: string;
  regeneration?: Regeneration;
};

export type PlanContext = {
  productIds: ReadonlySet<number>;
  fixture: FixtureShape & { kind: string };
};

function length(value: string): number {
  return Array.from(value).length;
}

// 区画の目印。zone が tier 以外のときは、tier を 0 として扱う。
export function slotKey(p: { zone: string; tier?: number | null; slot: number }): string {
  return `${p.zone}:${p.zone === "tier" ? (p.tier ?? 0) : 0}:${p.slot}`;
}

// 再生成では、商品の順番や案の番号より、使った区画が変わったかを見る。
export function occupiedSlots(plan: Plan): string[] {
  return plan.placements.map(slotKey).sort();
}

export function repeatsOccupiedSlots(
  plan: Plan,
  previous: readonly (readonly string[])[],
): boolean {
  const slots = occupiedSlots(plan);
  return previous.some(
    (old) => old.length === slots.length && old.every((slot, i) => slot === slots[i]),
  );
}

// 同じタブに戻ったときも違いが分かるよう、直近 2 回の飾りと重なりにくい組み合わせを選ぶ。
export function regenerationDecorations(input: GenerateInput): DecorationKey[][] | undefined {
  const previousRuns = input.regeneration?.previousRuns;
  if (!previousRuns || input.displayRequest) return undefined;

  const combinations = decorationsAllowedFor(input.fixture.kind)
    .reduce<DecorationKey[][]>((sets, key) => [...sets, ...sets.map((set) => [...set, key])], [[]])
    .filter((set) => set.length > 0 && set.length <= MAX_DECORATIONS);
  if (combinations.length < PLAN_COUNT) return undefined;

  const previous = previousRuns.flat();
  const same = (a: DecorationKey[], b: DecorationKey[]) =>
    a.length === b.length && a.every((key) => b.includes(key));
  const unused = [...combinations];
  return Array.from({ length: PLAN_COUNT }, (_, i) => {
    const score = (set: DecorationKey[]) =>
      previousRuns.filter((run) => same(set, run[i].decorations)).length * 100 +
      previous.filter((plan) => same(set, plan.decorations)).length * 10 +
      previousRuns.reduce(
        (sum, run) => sum + set.filter((key) => run[i].decorations.includes(key)).length,
        0,
      );
    unused.sort((a, b) => score(a) - score(b));
    return unused.shift()!;
  });
}

// 検査 3〜11。問題の説明を返す（空の配列なら合格）。説明はログ用で、画面には出さない。
export function checkPlan(plan: Plan, ctx: PlanContext): string[] {
  const problems: string[] = [];
  const { fixture } = ctx;

  const name = typeof plan.conceptName === "string" ? plan.conceptName : "";
  if (length(name.trim()) < 1 || length(name) > CONCEPT_NAME_MAX) {
    problems.push(`conceptName は 1〜${CONCEPT_NAME_MAX} 文字にしてください`);
  }

  const reason = typeof plan.reason === "string" ? plan.reason : "";
  if (length(reason) > REASON_MAX) {
    problems.push(`reason が ${REASON_MAX} 文字を超えています（${length(reason)} 文字）`);
  }
  if (reason.trim() === "") problems.push("reason が空です");

  const colors: unknown = plan.colors;
  if (
    !Array.isArray(colors) ||
    colors.length < 1 ||
    colors.length > MAX_PLAN_COLORS ||
    new Set(colors).size !== colors.length ||
    colors.some((c) => !(COLOR_KEYS as readonly string[]).includes(c as string))
  ) {
    problems.push(`colors は色表から選んだ 1〜${MAX_PLAN_COLORS} 色（重ならない）にしてください`);
  }

  // 検査 11: 飾りは 0〜3 個で、飾りの表にあり、重ならず、その陳列場所で使える
  const decorations: unknown = plan.decorations;
  const allowed = decorationsAllowedFor(fixture.kind);
  if (
    !Array.isArray(decorations) ||
    decorations.length > MAX_DECORATIONS ||
    new Set(decorations).size !== decorations.length ||
    decorations.some(
      (d) => !(DECORATION_KEYS as readonly string[]).includes(d as string) || !allowed.includes(d),
    )
  ) {
    problems.push(
      `decorations は、飾りの表から選んだ 0〜${MAX_DECORATIONS} 個（重ならない。この場所で使えるもの）にしてください`,
    );
  }

  const placements: unknown = plan.placements;
  if (!Array.isArray(placements) || placements.length < 1) {
    problems.push("placements は 1 つ以上必要です");
    return problems;
  }

  problems.push(...checkPlacements(placements as Placement[], ctx));

  if (!placements.some((p: Placement) => p?.productId === plan.mainProductId)) {
    problems.push("主役の商品が、置き場所に入っていません");
  }
  return problems;
}

// 置き場所（検査 3・5・6・7）。0 件でもよい。保存した計画の直しでも、同じ関数を使う。
export function checkPlacements(placements: readonly Placement[], ctx: PlanContext): string[] {
  const problems: string[] = [];
  const { fixture } = ctx;
  const seen = new Set<string>();
  for (const p of placements) {
    const where = `${p?.zone}/${p?.tier ?? "-"}/${p?.slot}`;
    if (!Number.isInteger(p?.productId) || !ctx.productIds.has(p.productId)) {
      problems.push(`登録にない商品番号です: ${p?.productId}`);
    }
    if (!(ZONE_KEYS as readonly string[]).includes(p?.zone)) {
      problems.push(`zone が正しくありません: ${where}`);
      continue;
    }
    if (p.zone === "tier") {
      if (p.tier == null) {
        problems.push(`zone が tier のときは tier が必要です: ${where}`);
        continue;
      }
      if (!Number.isInteger(p.tier) || p.tier < 1 || p.tier > fixture.tiers) {
        problems.push(`段の番号が範囲の外です: ${where}`);
        continue;
      }
    } else if (p.tier != null) {
      problems.push(`wall と floor には tier を付けません: ${where}`);
      continue;
    }
    const max =
      p.zone === "wall"
        ? fixture.wallSlots
        : p.zone === "floor"
          ? fixture.floorSlots
          : fixture.slotsPerTier;
    if (!Number.isInteger(p.slot) || p.slot < 1 || p.slot > max) {
      problems.push(`区画の番号が範囲の外です: ${where}`);
      continue;
    }
    const key = slotKey(p);
    if (seen.has(key)) problems.push(`同じ区画に 2 回置かれています: ${where}`);
    seen.add(key);
  }
  return problems;
}

// 検査 12・13。生成だけで行う（保存では行わない）。問題の説明を返す（空の配列なら合格）。
export function checkFeatured(plan: Plan, featuredProductIds: readonly number[]): string[] {
  const problems: string[] = [];
  const placed = new Set(
    (Array.isArray(plan.placements) ? plan.placements : []).map((p) => p?.productId),
  );
  for (const id of featuredProductIds) {
    if (!placed.has(id)) problems.push(`選んだ主役の商品が、置き場所に入っていません: ${id}`);
  }
  if (!featuredProductIds.includes(plan.mainProductId)) {
    problems.push("mainProductId が、選んだ主役の商品の中にありません");
  }
  return problems;
}

// 検査 14。生成だけで行う（保存と直しでは行わない）。壁の区画に置けるのは、壁にかけられる商品だけ。
// 壁の区画が空なのは、問題ない。登録にない商品番号は checkPlan が見るので、ここでは数えない。
export function checkWallProducts(plan: Plan, products: readonly GenerateProduct[]): string[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const placements = Array.isArray(plan.placements) ? plan.placements : [];
  const problems: string[] = [];
  for (const p of placements) {
    if (p?.zone !== "wall") continue;
    const product = byId.get(p.productId);
    if (!product || isWallProduct(product)) continue;
    const shape = illustrationLabel(product.kind, product.illustrationNo);
    problems.push(
      `壁の区画に、壁にかけられない商品があります: id=${product.id}（${shape ?? productKindLabel(product.kind)}）`,
    );
  }
  return problems;
}

// 区画ごとの状態（商品番号。空きは入れない）
function layoutOf(plan: Plan): Map<string, number> {
  return new Map(plan.placements.map((p) => [slotKey(p), p.productId]));
}

// 2 案が、少なくとも 1 つの区画で、商品または空きの状態が違うか
export function plansDiffer(a: Plan, b: Plan): boolean {
  const la = layoutOf(a);
  const lb = layoutOf(b);
  if (la.size !== lb.size) return true;
  for (const [key, productId] of la) {
    if (lb.get(key) !== productId) return true;
  }
  return false;
}

// 検査 1・2。問題の説明を返す（空の配列なら合格）。
export function checkPlanSet(plans: readonly Plan[]): string[] {
  if (!Array.isArray(plans) || plans.length !== PLAN_COUNT) {
    return [
      `案は、ちょうど ${PLAN_COUNT} つ必要です（${Array.isArray(plans) ? plans.length : 0} 個）`,
    ];
  }
  const problems: string[] = [];
  for (let i = 0; i < plans.length; i++) {
    for (let j = i + 1; j < plans.length; j++) {
      if (!plansDiffer(plans[i], plans[j])) {
        problems.push(`案 ${i + 1} と案 ${j + 1} が同じ配置です`);
      }
    }
  }
  return problems;
}
