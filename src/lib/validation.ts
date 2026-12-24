import { z } from "zod";
import {
  COLOR_KEYS,
  DECORATION_KEYS,
  DISPLAY_REQUEST_MAX,
  EDGE_SLOTS,
  FIXTURE_KIND_KEYS,
  FIXTURE_KINDS,
  FIXTURE_NAME_MAX,
  FIXTURE_NOTE_MAX,
  FEATURED_REQUIRED_MESSAGE,
  MAX_DECORATIONS,
  MAX_FEATURED,
  MAX_PLAN_COLORS,
  PLAN_COUNT,
  PLACEMENTS_INVALID_MESSAGE,
  PLAN_INVALID_MESSAGE,
  PLAN_NOTE_MAX,
  PLAN_TITLE_MAX,
  PRODUCT_KIND_KEYS,
  PRODUCT_NAME_MAX,
  PRODUCT_NOTE_MAX,
  SEASON_KEYS,
  THEME_MAX,
} from "@/lib/catalog";

// 商品と陳列場所の入力の検査。API とフォームの両方が、同じものを使う。
// 文字数は、見た目の 1 文字（絵文字なども 1 文字）で数える。
export function countChars(value: string): number {
  return Array.from(value).length;
}

const name = (label: string, max: number) =>
  z
    .string({ error: `${label}を入れてください` })
    .trim()
    .min(1, `${label}を入れてください`)
    .refine((v) => countChars(v) <= max, `${label}は ${max} 文字までです`);

// メモは書かなくてよい。空のときは null にして保存する。
const note = (max: number) =>
  z
    .string()
    .nullish()
    .refine((v) => v == null || countChars(v) <= max, `メモは ${max} 文字までです`)
    .transform((v) => (v == null || v.trim() === "" ? null : v.trim()));

export const productInputSchema = z.object({
  name: name("商品名", PRODUCT_NAME_MAX),
  kind: z.enum(PRODUCT_KIND_KEYS, { error: "種類を選んでください" }),
  color: z.enum(COLOR_KEYS, { error: "色を選んでください" }),
  season: z.enum(SEASON_KEYS, { error: "季節を選んでください" }),
  note: note(PRODUCT_NOTE_MAX),
});
export type ProductInput = z.output<typeof productInputSchema>;

const count = (label: string) =>
  z.number({ error: `${label}は数字で入れてください` }).int(`${label}は数字で入れてください`);

export const fixtureInputSchema = z
  .object({
    name: name("名前", FIXTURE_NAME_MAX),
    kind: z.enum(FIXTURE_KIND_KEYS, { error: "種類を選んでください" }),
    tiers: count("段の数"),
    slotsPerTier: count("1 段の区画の数"),
    wallSlots: count("壁の区画の数").default(0),
    floorSlots: count("床の区画の数").default(0),
    note: note(FIXTURE_NOTE_MAX),
  })
  .superRefine((value, ctx) => {
    const rule = FIXTURE_KINDS[value.kind];
    if (!rule) return;
    const check = (
      path: "tiers" | "slotsPerTier" | "wallSlots" | "floorSlots",
      label: string,
      range: { min: number; max: number },
      message?: string,
    ) => {
      const v = value[path];
      if (v < range.min || v > range.max) {
        ctx.addIssue({
          code: "custom",
          path: [path],
          message: message ?? `${label}は ${range.min} から ${range.max} までです`,
        });
      }
    };
    check(
      "tiers",
      "段の数",
      rule.tiers,
      rule.tiers.min === rule.tiers.max
        ? `${rule.label}の段の数は ${rule.tiers.min} です`
        : undefined,
    );
    check("slotsPerTier", "1 段の区画の数", rule.slotsPerTier);
    check("wallSlots", "壁の区画の数", EDGE_SLOTS);
    check("floorSlots", "床の区画の数", EDGE_SLOTS);
  });
export type FixtureInput = z.output<typeof fixtureInputSchema>;

// 陳列案を作る API の入力（docs/design.md「AI で 3 案を作る」）
export const colorPreferenceSchema = z.discriminatedUnion(
  "mode",
  [
    z.object({ mode: z.literal("auto") }),
    z.object({
      mode: z.literal("pick"),
      colors: z
        .array(z.enum(COLOR_KEYS), { error: `色を 1〜${MAX_PLAN_COLORS} 色選んでください` })
        .min(1, `色を 1〜${MAX_PLAN_COLORS} 色選んでください`)
        .max(MAX_PLAN_COLORS, `色は ${MAX_PLAN_COLORS} 色まで選べます`)
        .refine((colors) => new Set(colors).size === colors.length, "同じ色は 1 回だけ選べます"),
    }),
  ],
  { error: "希望の配色を選んでください" },
);
export type ColorPreference = z.output<typeof colorPreferenceSchema>;

// 陳列の希望は書かなくてよい。空（空白だけも）のときは undefined にして、AI には渡さない。
const displayRequest = z
  .string({ error: "陳列の希望は文字で入れてください" })
  .nullish()
  .refine(
    (v) => v == null || countChars(v.trim()) <= DISPLAY_REQUEST_MAX,
    `陳列の希望は ${DISPLAY_REQUEST_MAX} 文字までです`,
  )
  .transform((v) => (v == null || v.trim() === "" ? undefined : v.trim()));

const regenerationSchema = z.object({
  direction: z.enum(["left", "right", "center"]),
  previousRuns: z
    .array(
      z
        .array(
          z.object({
            // 最大の棚（5 段 × 6 区画）に、壁と床の最大数を足す。
            slots: z
              .array(z.string().regex(/^(?:tier:[1-5]:[1-8]|(?:wall|floor):0:[1-4])$/))
              .max(5 * 6 + 2 * EDGE_SLOTS.max)
              .transform((slots) => slots.sort()),
            decorations: z.array(z.enum(DECORATION_KEYS)).max(MAX_DECORATIONS),
          }),
        )
        .length(PLAN_COUNT),
    )
    .min(1)
    .max(2),
});
export type Regeneration = z.output<typeof regenerationSchema>;

export const generatePlansInputSchema = z.object({
  regeneration: regenerationSchema.optional(),
  theme: name("テーマ", THEME_MAX),
  displayRequest,
  fixtureId: z
    .number({ error: "陳列場所を選んでください" })
    .int("陳列場所を選んでください")
    .positive("陳列場所を選んでください"),
  season: z.enum(SEASON_KEYS, { error: "季節を選んでください" }),
  colorPreference: colorPreferenceSchema,
  featuredProductIds: z
    .array(
      z.number({ error: FEATURED_REQUIRED_MESSAGE }).int(FEATURED_REQUIRED_MESSAGE).positive(),
      {
        error: FEATURED_REQUIRED_MESSAGE,
      },
    )
    .min(1, FEATURED_REQUIRED_MESSAGE)
    .max(MAX_FEATURED, FEATURED_REQUIRED_MESSAGE)
    .refine((ids) => new Set(ids).size === ids.length, FEATURED_REQUIRED_MESSAGE),
});
export type GeneratePlansInput = z.output<typeof generatePlansInputSchema>;

// 陳列計画を保存する API の入力（選んだ 1 案だけ）。
// 案の中身は、形（型）だけをここで見る。値の決まり（検査 3〜11）は checkPlan が見る。
const placementsBody = z.array(
  z.object({
    productId: z.number().int(),
    zone: z.string(),
    tier: z.number().int().nullish(),
    slot: z.number().int(),
  }),
);

const planBody = z.object(
  {
    conceptName: z.string(),
    colors: z.array(z.string()),
    mainProductId: z.number().int(),
    placements: placementsBody,
    decorations: z.array(z.string()),
    reason: z.string(),
  },
  { error: PLAN_INVALID_MESSAGE },
);

export const savePlanInputSchema = z.object({
  fixtureId: z
    .number({ error: "陳列場所を選んでください" })
    .int("陳列場所を選んでください")
    .positive("陳列場所を選んでください"),
  theme: name("テーマ", THEME_MAX),
  season: z.enum(SEASON_KEYS, { error: "季節を選んでください" }),
  title: name("タイトル", PLAN_TITLE_MAX),
  note: note(PLAN_NOTE_MAX),
  plan: planBody,
});
export type SavePlanInput = z.output<typeof savePlanInputSchema>;
// 保存の画面が、送る前に見る項目（タイトルとメモ）
export const planTitleNoteSchema = savePlanInputSchema.pick({ title: true, note: true });

// 保存した陳列計画を直す API の入力。直せるのはタイトル、メモ、置き場所だけ。
// 置き場所は 0 件でもよい。値の決まりは checkPlacements が見る。
export const updatePlanInputSchema = savePlanInputSchema.pick({ title: true, note: true }).extend({
  placements: placementsBody,
});
export type UpdatePlanInput = z.output<typeof updatePlanInputSchema>;

export type FieldErrors = Record<string, string>;

// URL の番号。正の整数（データベースの integer に入る大きさ）だけ。ほかは null（見つかりません）。
export function parseId(raw: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const id = Number(raw);
  return id <= 2_147_483_647 ? id : null;
}

// 項目ごとに、最初の 1 つの文だけを返す（画面は、欄の下に 1 つ出す）
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    // 案の中の細かい誤りは、英語の文を出さずに、決まった 1 つの文にする
    if (key && !(key in result)) {
      result[key] =
        key === "plan"
          ? PLAN_INVALID_MESSAGE
          : key === "placements"
            ? PLACEMENTS_INVALID_MESSAGE
            : issue.message;
    }
  }
  return result;
}
