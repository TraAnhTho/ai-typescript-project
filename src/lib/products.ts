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
