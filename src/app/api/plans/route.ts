import {
  errorResponse,
  invalidInput,
  notFoundResponse,
  readJson,
  unauthorized,
} from "@/lib/api-response";
import { PLAN_INVALID_MESSAGE, PLAN_LIMIT_MESSAGE } from "@/lib/catalog";
import { createDisplayPlan, listDisplayPlans } from "@/lib/display-plans";
import { findFixture } from "@/lib/fixtures";
import { checkPlan, type Plan } from "@/lib/plan";
import { productsInPlacements } from "@/lib/plan-display";
import { listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { savePlanInputSchema, toFieldErrors } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const [plans, products] = await Promise.all([listDisplayPlans(user.id), listProducts(user.id)]);
  return Response.json({
    plans: plans.map((plan) => ({
      ...plan,
      products: productsInPlacements(plan.placements, products),
    })),
  });
}

// 選んだ 1 案だけを保存する。「3 案あること」「案どうしが違うこと」は、ここでは検査しない。
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = savePlanInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));
  const input = parsed.data;

  const fixture = await findFixture(user.id, input.fixtureId);
  if (!fixture) return notFoundResponse();

  const products = await listProducts(user.id);
  const problems = checkPlan(input.plan as Plan, {
    productIds: new Set(products.map((p) => p.id)),
    fixture,
  });
  if (problems.length > 0) return invalidInput({ plan: PLAN_INVALID_MESSAGE });

  const saved = await createDisplayPlan(user.id, input, fixture);
  if (saved === "limit") return errorResponse(409, PLAN_LIMIT_MESSAGE);
  if (saved === "fixture_missing") return notFoundResponse();
  if (saved === "fixture_changed") return invalidInput({ plan: PLAN_INVALID_MESSAGE });
  return Response.json({ plan: saved }, { status: 201 });
}
