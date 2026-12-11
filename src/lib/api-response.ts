import "server-only";
import type { FieldErrors } from "@/lib/validation";

// エラーの返し方は、どの API も同じ形: { error: 日本語の文, fieldErrors?: { 項目: 文 } }
export function errorResponse(status: number, error: string, fieldErrors?: FieldErrors) {
  return Response.json(fieldErrors ? { error, fieldErrors } : { error }, { status });
}

export function unauthorized() {
  return errorResponse(401, "ログインしてください。");
}

export function invalidInput(fieldErrors?: FieldErrors) {
  return errorResponse(400, "入力を確かめてください。", fieldErrors);
}

export function notFoundResponse() {
  return errorResponse(404, "見つかりません。");
}

export function serverError() {
  return errorResponse(500, "うまくいきませんでした。もう一度お試しください。");
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
