import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

// 統合テストで使う、2 人のユーザーを作る・消す道具
export async function createTestUsers() {
  const tag = randomUUID().slice(0, 8);
  const users = await Promise.all(
    ["a", "b"].map((who) =>
      prisma.user.create({
        data: {
          id: `it-${who}-${tag}`,
          name: `テスト ${who}`,
          email: `it-${who}-${tag}@example.com`,
        },
      }),
    ),
  );
  return { a: users[0], b: users[1] };
}

// ユーザーを消すと、その人の商品と陳列場所も一緒に消える（onDelete: Cascade）。
// 陳列場所は、陳列計画があると消せない（Restrict）ので、先に陳列計画を消す。
export async function deleteTestUsers(ids: string[]) {
  await prisma.displayPlan.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

export function jsonRequest(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
