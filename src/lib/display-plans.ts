import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_PLANS } from "@/lib/catalog";
import { parseColors, parseDecorations, parsePlacements } from "@/lib/plan-display";
import { prisma, withUserWriteLock } from "@/lib/prisma";
import type { SavePlanInput } from "@/lib/validation";

const select = {
  id: true,
  title: true,
  theme: true,
  season: true,
  conceptName: true,
  colors: true,
  mainProductId: true,
  placements: true,
  decorations: true,
  reason: true,
  note: true,
  createdAt: true,
  fixture: {
    select: {
      id: true,
      name: true,
      kind: true,
      tiers: true,
      slotsPerTier: true,
      wallSlots: true,
      floorSlots: true,
    },
  },
} as const;

type Row = Prisma.DisplayPlanGetPayload<{ select: typeof select }>;

// json の列を、型のついた値にする（形が合わないときは空）
function toView(row: Row) {
  return {
    ...row,
    colors: parseColors(row.colors),
    placements: parsePlacements(row.placements),
    decorations: parseDecorations(row.decorations),
  };
}

export type DisplayPlanView = ReturnType<typeof toView>;

// 一覧は新しい順。上限と同じ件数まで。いつも、ログインしている人の userId で絞る。
export async function listDisplayPlans(userId: string): Promise<DisplayPlanView[]> {
  const rows = await prisma.displayPlan.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_PLANS,
    select,
  });
  return rows.map(toView);
}

// 番号が、ログインしている人の陳列計画のときだけ返す（ほかの人のものと、ない番号は null）
export async function findDisplayPlan(userId: string, id: number): Promise<DisplayPlanView | null> {
  const row = await prisma.displayPlan.findFirst({ where: { id, userId }, select });
  return row ? toView(row) : null;
}

// 上限は userId ごとに数える。上限に達していたら null を返す。
// 呼ぶ前に、陳列場所と商品番号がログインしている人のものか、案の内容が正しいかを確かめておく。
export function createDisplayPlan(userId: string, input: SavePlanInput) {
  const { plan } = input;
  return withUserWriteLock(userId, async (tx) => {
    const count = await tx.displayPlan.count({ where: { userId } });
    if (count >= MAX_PLANS) return null;
    const row = await tx.displayPlan.create({
      data: {
        userId,
        fixtureId: input.fixtureId,
        title: input.title,
        theme: input.theme,
        season: input.season,
        note: input.note,
        conceptName: plan.conceptName,
        colors: plan.colors,
        mainProductId: plan.mainProductId,
        // 壁と床には tier を入れない
        placements: plan.placements.map((p) => ({
          productId: p.productId,
          zone: p.zone,
          ...(p.zone === "tier" ? { tier: p.tier } : {}),
          slot: p.slot,
        })),
        decorations: plan.decorations,
        reason: plan.reason,
      },
      select,
    });
    return toView(row);
  });
}
