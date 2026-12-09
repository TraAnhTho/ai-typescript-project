import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

// 開発中のホットリロードで接続が増え続けないように、1つの PrismaClient を使い回す
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  // アプリからはプール接続（ホスト名に -pooler が付くほう）で接続する
  // DATABASE_URL が無いときは、データベースに問い合わせた時点でエラーになる
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// 同じユーザーの登録を順番に処理する。ロック取得後の件数を使って上限を判定する。
export function withUserWriteLock<T>(
  userId: string,
  write: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId} FOR NO KEY UPDATE`;
      return write(tx);
    },
    { isolationLevel: "ReadCommitted" },
  );
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
