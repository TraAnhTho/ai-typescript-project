import { afterEach, describe, expect, it, vi } from "vitest";
import { getModel, getOpenAI, isAiMock } from "./client";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isAiMock", () => {
  it("AI_MOCK が true のときだけ true を返す", () => {
    vi.stubEnv("AI_MOCK", "true");
    expect(isAiMock()).toBe(true);

    vi.stubEnv("AI_MOCK", "false");
    expect(isAiMock()).toBe(false);
  });
});

describe("getModel", () => {
  it("OPENAI_MODEL が空のときは例外を投げる", () => {
    vi.stubEnv("OPENAI_MODEL", "");
    expect(() => getModel()).toThrow("OPENAI_MODEL");
  });
});

describe("getOpenAI", () => {
  it("時間切れは 110 秒、再試行は 0 回", () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key-not-used");
    const client = getOpenAI();
    expect(client.timeout).toBe(110_000);
    expect(client.maxRetries).toBe(0);
    expect(getOpenAI()).toBe(client);
  });
});
