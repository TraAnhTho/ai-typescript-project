import "server-only";
import OpenAI from "openai";
import { AI_SERVER_TIMEOUT_MS } from "@/lib/catalog";

let client: OpenAI | undefined;

// OpenAI のクライアント。API キーは環境変数 OPENAI_API_KEY から読まれる
// 画面の 120 秒より少し前に時間切れにするため、タイムアウトを 110 秒、再試行を 0 回にしている（SDK の既定は 10 分・2 回）
// 再試行があると合計の時間が 120 秒を超え、AI も自動で呼び直されてしまう
export function getOpenAI(): OpenAI {
  client ??= new OpenAI({ timeout: AI_SERVER_TIMEOUT_MS, maxRetries: 0 });
  return client;
}

// 使うモデル。教材にモデル名を書かないため、メンターが指定したものを .env の OPENAI_MODEL に入れる
export function getModel(): string {
  const model = process.env.OPENAI_MODEL;
  if (!model) {
    throw new Error("OPENAI_MODEL が設定されていません。.env を確認してください。");
  }
  return model;
}

// AI_MOCK=true のときは OpenAI を呼ばず、決まった出力を返す（E2E テストや、API キーが無いときの確認に使う）
export function isAiMock(): boolean {
  return process.env.AI_MOCK === "true";
}
