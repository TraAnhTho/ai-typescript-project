import type { FieldErrors } from "@/lib/validation";

export type PostResult =
  { ok: true; data: unknown } | { ok: false; error: string; fieldErrors?: FieldErrors };

// フォームから API に送る（ブラウザで使う）。失敗したときは、画面に出す日本語の文を返す。
export async function sendJson(
  method: "POST" | "PATCH",
  url: string,
  body: unknown,
): Promise<PostResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "通信できませんでした。もう一度お試しください。" };
  }
  // 成功の本文は、必要な画面だけが使う（読めなければ null）
  if (response.ok) return { ok: true, data: await response.json().catch(() => null) };

  let data: { error?: unknown; fieldErrors?: unknown } = {};
  try {
    data = await response.json();
  } catch {
    // 本文が読めないときは、下の決まった文を出す
  }
  return {
    ok: false,
    error:
      typeof data.error === "string"
        ? data.error
        : "うまくいきませんでした。もう一度お試しください。",
    fieldErrors:
      data.fieldErrors && typeof data.fieldErrors === "object"
        ? (data.fieldErrors as FieldErrors)
        : undefined,
  };
}

export function postJson(url: string, body: unknown): Promise<PostResult> {
  return sendJson("POST", url, body);
}

export function patchJson(url: string, body: unknown): Promise<PostResult> {
  return sendJson("PATCH", url, body);
}
