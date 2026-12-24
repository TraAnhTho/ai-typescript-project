import "server-only";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { getModel, getOpenAI, isAiMock } from "@/lib/ai/client";
import { AiOutputError } from "@/lib/ai/errors";
import { mockGeneratePlans } from "@/lib/ai/mocks/generate-plans";
import {
  buildGeneratePlansInput,
  GENERATE_PLANS_INSTRUCTIONS,
} from "@/lib/ai/prompts/generate-plans";
import {
  checkDecorationCount,
  checkFeatured,
  checkMainShare,
  checkPlan,
  checkPlanSet,
  checkWallProducts,
  placementSchema,
  planSchema,
  type GenerateInput,
  type Plan,
} from "@/lib/plan";

// OpenAI に求める形（Structured Outputs）。tier は、wall と floor のとき null にする。
// 文字の長さや数の決まりは、スキーマではなく、サーバーの検査（src/lib/plan.ts）で確かめる。
const aiPlansSchema = z.object({
  plans: z.array(
    planSchema.extend({
      placements: z.array(placementSchema.extend({ tier: z.number().int().nullable() })),
    }),
  ),
});

async function askOpenAI(input: GenerateInput): Promise<Plan[]> {
  // 呼ぶのは 1 回だけ（再試行はクライアントの設定でも 0 回）
  const response = await getOpenAI().responses.parse({
    model: getModel(),
    instructions: GENERATE_PLANS_INSTRUCTIONS,
    input: buildGeneratePlansInput(input),
    text: { format: zodTextFormat(aiPlansSchema, "display_plans") },
  });
  const parsed = aiPlansSchema.safeParse(response.output_parsed);
  if (!parsed.success) throw new AiOutputError("AI の答えを読み取れませんでした");
  return parsed.data.plans.map((plan) => ({
    ...plan,
    placements: plan.placements.map(({ tier, ...rest }) =>
      tier == null ? rest : { ...rest, tier },
    ),
  }));
}

// 陳列案を 3 つ作る。AI_MOCK=true のときは OpenAI を呼ばず、モックを使う。
// どちらの結果も、同じ検査（出力の検査 1〜14）を通る。合わなければ AiOutputError。
export async function generatePlans(input: GenerateInput): Promise<Plan[]> {
  const plans = isAiMock() ? mockGeneratePlans(input) : await askOpenAI(input);

  const problems = checkPlanSet(plans);
  const ctx = { productIds: new Set(input.products.map((p) => p.id)), fixture: input.fixture };
  plans.forEach((plan, i) => {
    const found = [
      ...checkPlan(plan, ctx),
      ...checkFeatured(plan, input.featuredProductIds),
      ...checkWallProducts(plan, input.products),
      ...checkMainShare(plan, input.featuredProductIds, input.fixture),
      ...checkDecorationCount(plan),
    ];
    for (const problem of found) problems.push(`案 ${i + 1}: ${problem}`);
  });
  if (problems.length > 0) {
    throw new AiOutputError(`AI の答えが決まりに合いません: ${problems.join(" / ")}`);
  }
  return plans;
}
