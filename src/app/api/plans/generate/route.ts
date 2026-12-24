import { APIConnectionError, APIConnectionTimeoutError, APIError } from "openai";
import {
  errorResponse,
  invalidInput,
  notFoundResponse,
  readJson,
  unauthorized,
} from "@/lib/api-response";
import { generatePlans } from "@/lib/ai/generate-plans";
import { AiOutputError } from "@/lib/ai/errors";
import {
  FEATURED_REQUIRED_MESSAGE,
  GENERATE_FAILURE_MESSAGE,
  GENERATE_NEEDS_DATA_MESSAGE,
  GENERATE_TIMEOUT_MESSAGE,
} from "@/lib/catalog";
import { findFixture } from "@/lib/fixtures";
import { listProducts } from "@/lib/products";
import { getCurrentUser } from "@/lib/session";
import { generatePlansInputSchema, toFieldErrors } from "@/lib/validation";

// AI を待つ時間（サーバーの時間切れは 110 秒）より長くする。
// Vercel では Fluid compute を使う（設計書の時間切れの節を参照）。
export const maxDuration = 120;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = generatePlansInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidInput(toFieldErrors(parsed.error));
  const {
    theme,
    fixtureId,
    season,
    colorPreference,
    featuredProductIds,
    displayRequest,
    regeneration,
  } = parsed.data;

  const fixture = await findFixture(user.id, fixtureId);
  if (!fixture) return notFoundResponse();

  const products = await listProducts(user.id);
  if (products.length === 0) return errorResponse(400, GENERATE_NEEDS_DATA_MESSAGE);

  // 主役の商品は、ログインしている人の商品だけ（ほかの人の商品番号もここで 400）
  const mine = new Set(products.map((p) => p.id));
  if (featuredProductIds.some((id) => !mine.has(id))) {
    return invalidInput({ featuredProductIds: FEATURED_REQUIRED_MESSAGE });
  }

  try {
    const plans = await generatePlans({
      theme,
      season,
      colorPreference,
      fixture,
      products: [...products].sort((a, b) => a.id - b.id),
      featuredProductIds,
      displayRequest,
      regeneration,
    });
    return Response.json({ plans });
  } catch (error) {
    if (error instanceof APIConnectionTimeoutError) {
      console.error("陳列案を作れませんでした", "OpenAI timeout");
      return errorResponse(504, GENERATE_TIMEOUT_MESSAGE);
    }

    // 外部サービスの本文、コード、ヘッダーには秘密の情報が含まれることがある。
    const detail =
      error instanceof AiOutputError
        ? error.message
        : error instanceof APIConnectionError
          ? "OpenAI connection error"
          : error instanceof APIError
            ? { provider: "OpenAI", status: error.status }
            : "AI configuration or generation error";
    console.error("陳列案を作れませんでした", detail);
    return errorResponse(502, GENERATE_FAILURE_MESSAGE);
  }
}
