import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_PLANS } from "@/lib/catalog";
import type { FixtureShape } from "@/lib/plan";
import { parseColors, parseDecorations, parsePlacements } from "@/lib/plan-display";
import { prisma, withUserWriteLock } from "@/lib/prisma";
import type { SavePlanInput, UpdatePlanInput } from "@/lib/validation";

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

// 壁と床には tier を入れない
function storedPlacements(
  placements: readonly { productId: number; zone: string; tier?: number | null; slot: number }[],
) {
  return placements.map((p) => ({
    productId: p.productId,
    zone: p.zone,
    ...(p.zone === "tier" ? { tier: p.tier } : {}),
    slot: p.slot,
  }));
}

// タイトル、メモ、置き場所だけを直す（ほかの列は変えない）。
// 検索は { id, userId }。当てはまる計画がなければ null。呼ぶ前に、置き場所の内容を確かめておく。
export async function updateDisplayPlan(
  userId: string,
  id: number,
  input: Pick<UpdatePlanInput, "title" | "note" | "placements">,
): Promise<DisplayPlanView | null> {
  const { count } = await prisma.displayPlan.updateMany({
    where: { id, userId },
    data: {
      title: input.title,
      note: input.note,
      placements: storedPlacements(input.placements),
    },
  });
  if (count === 0) return null;
  return findDisplayPlan(userId, id);
}

// 消せたら true。ほかの人の計画や、ない番号は false。
export async function deleteDisplayPlan(userId: string, id: number): Promise<boolean> {
  const { count } = await prisma.displayPlan.deleteMany({ where: { id, userId } });
  return count > 0;
}

// 上限は userId ごとに数える。上限に達していたら "limit" を返す。
// 呼ぶ前に、陳列場所と商品番号がログインしている人のものか、案の内容が正しいかを確かめておく（checkedFixture は、そのとき見た陳列場所）。
// 確かめたあとで、陳列場所が消された・数や種類が直された場合は、保存しない（陳列場所の直しも同じロックの中で行う）。
export function createDisplayPlan(
  userId: string,
  input: SavePlanInput,
  checkedFixture: FixtureShape & { kind: string },
): Promise<DisplayPlanView | "limit" | "fixture_missing" | "fixture_changed"> {
  const { plan } = input;
  return withUserWriteLock(userId, async (tx) => {
    const fixture = await tx.fixture.findFirst({
      where: { id: input.fixtureId, userId },
      select: { kind: true, tiers: true, slotsPerTier: true, wallSlots: true, floorSlots: true },
    });
    if (!fixture) return "fixture_missing" as const;
    if (
      fixture.kind !== checkedFixture.kind ||
      fixture.tiers !== checkedFixture.tiers ||
      fixture.slotsPerTier !== checkedFixture.slotsPerTier ||
      fixture.wallSlots !== checkedFixture.wallSlots ||
      fixture.floorSlots !== checkedFixture.floorSlots
    ) {
      return "fixture_changed" as const;
    }
    const count = await tx.displayPlan.count({ where: { userId } });
    if (count >= MAX_PLANS) return "limit" as const;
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
        placements: storedPlacements(plan.placements),
        decorations: plan.decorations,
        reason: plan.reason,
      },
      select,
    });
    return toView(row);
  });
}
