import "server-only";
import {
  FIXTURE_IN_USE_KIND_MESSAGE,
  FIXTURE_IN_USE_SHRINK_MESSAGE,
  MAX_FIXTURES,
} from "@/lib/catalog";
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

type SizeFields = {
  kind: string;
  tiers: number;
  slotsPerTier: number;
  wallSlots: number;
  floorSlots: number;
};

export type FixtureChange =
  | { status: "ok"; fixture: FixtureRow }
  | { status: "not_found" }
  | { status: "in_use"; message: string };

// 使われている陳列場所で、できない直し方があれば、その理由の文を返す。
// 「使われているか」だけで決める（陳列計画の置き場所は調べない）。
export function inUseChangeProblem(current: SizeFields, next: SizeFields): string | null {
  if (current.kind !== next.kind) return FIXTURE_IN_USE_KIND_MESSAGE;
  if (
    next.tiers < current.tiers ||
    next.slotsPerTier < current.slotsPerTier ||
    next.wallSlots < current.wallSlots ||
    next.floorSlots < current.floorSlots
  ) {
    return FIXTURE_IN_USE_SHRINK_MESSAGE;
  }
  return null;
}

// 直す。検索は { id, userId }。使われているかの確かめと直しは、同じユーザーの書き込みのロックの中で行う
// （陳列計画の保存も同じロックを使うので、確かめたあとに計画が増えることはない）。
export function updateFixture(
  userId: string,
  id: number,
  input: FixtureInput,
): Promise<FixtureChange> {
  return withUserWriteLock(userId, async (tx): Promise<FixtureChange> => {
    const current = await tx.fixture.findFirst({ where: { id, userId }, select });
    if (!current) return { status: "not_found" };
    const used = (await tx.displayPlan.count({ where: { fixtureId: id, userId } })) > 0;
    if (used) {
      const message = inUseChangeProblem(current, input);
      if (message) return { status: "in_use", message };
    }
    await tx.fixture.updateMany({
      where: { id, userId },
      data: {
        name: input.name,
        kind: input.kind,
        tiers: input.tiers,
        slotsPerTier: input.slotsPerTier,
        wallSlots: input.wallSlots,
        floorSlots: input.floorSlots,
        note: input.note,
      },
    });
    const fixture = await tx.fixture.findFirst({ where: { id, userId }, select });
    return fixture ? { status: "ok", fixture } : { status: "not_found" };
  });
}

// 消す。使われていれば消さない。外部キー（Restrict）の失敗も「使われている」として返す。
export async function deleteFixture(
  userId: string,
  id: number,
): Promise<"deleted" | "not_found" | "in_use"> {
  try {
    return await withUserWriteLock(userId, async (tx) => {
      const current = await tx.fixture.findFirst({ where: { id, userId }, select: { id: true } });
      if (!current) return "not_found" as const;
      if ((await tx.displayPlan.count({ where: { fixtureId: id, userId } })) > 0) {
        return "in_use" as const;
      }
      const { count } = await tx.fixture.deleteMany({ where: { id, userId } });
      return count > 0 ? ("deleted" as const) : ("not_found" as const);
    });
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "P2003") return "in_use";
    throw error;
  }
}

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
