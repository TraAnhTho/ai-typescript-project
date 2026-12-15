import { notFoundResponse, unauthorized } from "@/lib/api-response";
import { findDisplayPlan } from "@/lib/display-plans";
import { listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { parseId } from "@/lib/validation";

// 陳列計画の詳細。プレビューと区画の選択欄のために、利用者の全商品も返す。
export async function GET(_request: Request, { params }: RouteContext<"/api/plans/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const [plan, products] = await Promise.all([findDisplayPlan(user.id, id), listProducts(user.id)]);
  if (!plan) return notFoundResponse();
  return Response.json({ plan, products });
}
