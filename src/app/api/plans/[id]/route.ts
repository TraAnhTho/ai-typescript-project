import { invalidInput, notFoundResponse, readJson, unauthorized } from "@/lib/api-response";
import { PLACEMENTS_INVALID_MESSAGE } from "@/lib/catalog";
import { deleteDisplayPlan, findDisplayPlan, updateDisplayPlan } from "@/lib/display-plans";
import { checkPlacements, type Placement } from "@/lib/plan";
import { listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { parseId, toFieldErrors, updatePlanInputSchema } from "@/lib/validation";

type Context = RouteContext<"/api/plans/[id]">;

// 陳列計画の詳細。プレビューと区画の選択欄のために、利用者の全商品も返す。
export async function GET(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const [plan, products] = await Promise.all([findDisplayPlan(user.id, id), listProducts(user.id)]);
  if (!plan) return notFoundResponse();
  return Response.json({ plan, products });
}

// 直せるのは、タイトル、メモ、置き場所だけ。主役の商品が置かれているかは、検査しない。
export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const plan = await findDisplayPlan(user.id, id);
  if (!plan) return notFoundResponse();

  const parsed = updatePlanInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));
  const input = parsed.data;

  const products = await listProducts(user.id);
  const problems = checkPlacements(input.placements as Placement[], {
    productIds: new Set(products.map((p) => p.id)),
    fixture: plan.fixture,
  });
  if (problems.length > 0) return invalidInput({ placements: PLACEMENTS_INVALID_MESSAGE });

  const updated = await updateDisplayPlan(user.id, id, input);
  if (!updated) return notFoundResponse();
  return Response.json({ plan: updated });
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (id === null) return notFoundResponse();

  const deleted = await deleteDisplayPlan(user.id, id);
  if (!deleted) return notFoundResponse();
  return new Response(null, { status: 204 });
}
