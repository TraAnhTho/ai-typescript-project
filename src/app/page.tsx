import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";

// ログインしていなければ /login へ（requireUser）。ログインしていれば、商品一覧へ。
// 「GiftCorner AI」の画面の入口。陳列計画の一覧（/plans）ができたら（タスク 3）、移動先を /plans に変える。
export default async function Home() {
  await requireUser();
  redirect("/products");
}
