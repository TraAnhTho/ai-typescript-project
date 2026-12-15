import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";

// ログインしていなければ /login へ（requireUser）。ログインしていれば、陳列計画の一覧へ。
export default async function Home() {
  await requireUser();
  redirect("/plans");
}
