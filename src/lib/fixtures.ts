import "server-only";
import { MAX_FIXTURES } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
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

export type FixtureRow = Awaited<ReturnType<typeof listFixtures>>[number];

// 上限は userId ごとに数える。上限に達していたら null を返す。
export async function createFixture(userId: string, input: FixtureInput) {
  const count = await prisma.fixture.count({ where: { userId } });
  if (count >= MAX_FIXTURES) return null;
  return prisma.fixture.create({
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
}
