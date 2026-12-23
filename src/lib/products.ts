import "server-only";
import { MAX_PRODUCTS } from "@/lib/catalog";
import { chooseIllustrationNo } from "@/lib/illustration";
import { prisma, withUserWriteLock } from "@/lib/prisma";
import type { ProductInput } from "@/lib/validation";

const select = {
  id: true,
  name: true,
  kind: true,
  color: true,
  season: true,
  note: true,
  illustrationNo: true,
  createdAt: true,
} as const;

// 一覧は新しい順。上限と同じ件数まで。いつも、ログインしている人の userId で絞る。
export function listProducts(userId: string) {
  return prisma.product.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_PRODUCTS,
    select,
  });
}

export type ProductRow = Awaited<ReturnType<typeof listProducts>>[number];

// 直す。検索は { id, userId }。当てはまる商品がなければ null。
// イラスト番号は、種類が変わったときだけ決め直す（同じ種類なら、そのまま）。
export function updateProduct(userId: string, id: number, input: ProductInput) {
  return withUserWriteLock(userId, async (tx) => {
    const current = await tx.product.findFirst({
      where: { id, userId },
      select: { kind: true },
    });
    if (!current) return null;
    const kindChanged = current.kind !== input.kind;
    await tx.product.updateMany({
      where: { id, userId },
      data: {
        name: input.name,
        kind: input.kind,
        color: input.color,
        season: input.season,
        note: input.note,
        ...(kindChanged ? { illustrationNo: chooseIllustrationNo(input.kind, input.name) } : {}),
      },
    });
    return tx.product.findFirst({ where: { id, userId }, select });
  });
}

// 消せたら true。ほかの人の商品や、ない番号は false。保存した陳列計画で使われていても消せる。
export async function deleteProduct(userId: string, id: number): Promise<boolean> {
  const { count } = await prisma.product.deleteMany({ where: { id, userId } });
  return count > 0;
}

// 上限は userId ごとに数える。上限に達していたら null を返す。
export function createProduct(userId: string, input: ProductInput) {
  return withUserWriteLock(userId, async (tx) => {
    const count = await tx.product.count({ where: { userId } });
    if (count >= MAX_PRODUCTS) return null;
    return tx.product.create({
      data: {
        userId,
        name: input.name,
        kind: input.kind,
        color: input.color,
        season: input.season,
        note: input.note,
        illustrationNo: chooseIllustrationNo(input.kind, input.name),
      },
      select,
    });
  });
}
