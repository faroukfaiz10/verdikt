import { describe, expect, it } from "vitest";

import { RateLimiter } from "~/rpc/rate-limiter";

function limiter() {
  const clock = { now: 0 };
  return {
    clock,
    limiter: new RateLimiter({ calls: 2, windowMs: 60_000 }, () => clock.now),
  };
}

describe("RateLimiter", () => {
  it("lets the calls of a window through, then says how long to wait", () => {
    const { clock, limiter: limits } = limiter();

    expect(limits.take("10.0.0.1")).toBeNull();
    clock.now = 15_000;
    expect(limits.take("10.0.0.1")).toBeNull();
    expect(limits.take("10.0.0.1")).toBe(45);
  });

  it("counts each address apart", () => {
    const { limiter: limits } = limiter();
    limits.take("10.0.0.1");
    limits.take("10.0.0.1");

    expect(limits.take("10.0.0.2")).toBeNull();
  });

  it("opens a new window once the last one is over", () => {
    const { clock, limiter: limits } = limiter();
    limits.take("10.0.0.1");
    limits.take("10.0.0.1");
    clock.now = 60_000;

    expect(limits.take("10.0.0.1")).toBeNull();
  });
});
