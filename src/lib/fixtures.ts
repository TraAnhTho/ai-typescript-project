import "server-only";
import { MAX_FIXTURES } from "@/lib/catalog";
import { prisma, withUserWriteLock } from "@/lib/prisma";
import type { FixtureInput } from "@/lib/validation";

const select = {
  id: true,
  name: true,
  kind: true,
  tiers: true,
  slotsPerTier: true,
  wallSlots: true,
  floorSlots: true,
  note: true,
  createdAt: true,
} as const;

// 一覧は新しい順。上限と同じ件数まで。いつも、ログインしている人の userId で絞る。
export function listFixtures(userId: string) {
  return prisma.fixture.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_FIXTURES,
    select,
  });
}

// 番号が、ログインしている人の陳列場所のときだけ返す（ほかの人のものと、ない番号は null）
export function findFixture(userId: string, id: number) {
  return prisma.fixture.findFirst({ where: { id, userId }, select });
}

export type FixtureRow = Awaited<ReturnType<typeof listFixtures>>[number];

// 上限は userId ごとに数える。上限に達していたら null を返す。
export function createFixture(userId: string, input: FixtureInput) {
  return withUserWriteLock(userId, async (tx) => {
    const count = await tx.fixture.count({ where: { userId } });
    if (count >= MAX_FIXTURES) return null;
    return tx.fixture.create({
      data: {
        userId,
        name: input.name,
        kind: input.kind,
        tiers: input.tiers,
        slotsPerTier: input.slotsPerTier,
        wallSlots: input.wallSlots,
        floorSlots: input.floorSlots,
        note: input.note,
      },
      select,
    });
  });
}
