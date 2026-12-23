import { describe, it, expect, beforeEach } from "vitest";
import { checkRateLimit, resetRateLimitStore } from "@/lib/rate-limit";

describe("Rate limiter", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("allows requests up to limit and blocks thereafter", () => {
    expect(checkRateLimit("test:user", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test:user", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test:user", 2, 60_000).allowed).toBe(false);
  });
});
