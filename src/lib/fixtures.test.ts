import { describe, expect, it, vi } from "vitest";
import { FIXTURE_IN_USE_KIND_MESSAGE, FIXTURE_IN_USE_SHRINK_MESSAGE } from "@/lib/catalog";

vi.mock("@/lib/prisma", () => ({ prisma: {}, withUserWriteLock: vi.fn() }));

import { inUseChangeProblem } from "./fixtures";

const current = { kind: "shelf", tiers: 3, slotsPerTier: 4, wallSlots: 2, floorSlots: 2 };

describe("inUseChangeProblem（使われている陳列場所の直し方）", () => {
  it("種類を変えると、理由が返る", () => {
    expect(inUseChangeProblem(current, { ...current, kind: "window" })).toBe(
      FIXTURE_IN_USE_KIND_MESSAGE,
    );
  });

  it.each(["tiers", "slotsPerTier", "wallSlots", "floorSlots"] as const)(
    "%s を減らすと、理由が返る",
    (key) => {
      expect(inUseChangeProblem(current, { ...current, [key]: current[key] - 1 })).toBe(
        FIXTURE_IN_USE_SHRINK_MESSAGE,
      );
    },
  );

  it("同じ数と、増やすことは、できる", () => {
    expect(inUseChangeProblem(current, current)).toBeNull();
    expect(
      inUseChangeProblem(current, {
        ...current,
        tiers: 5,
        slotsPerTier: 6,
        wallSlots: 4,
        floorSlots: 4,
      }),
    ).toBeNull();
  });
});
