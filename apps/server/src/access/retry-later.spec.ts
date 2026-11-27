import { describe, expect, it } from "vitest";

import { RetryLater } from "~/access/retry-later";

describe("RetryLater", () => {
  it("tells a caller the server migrates, and to come back in two seconds", () => {
    const refusal = RetryLater.migrating();

    expect(refusal.toJSON()).toEqual({
      defined: true,
      code: "SERVER.MIGRATING",
      status: 503,
      message: "The server is updating its database. Try again shortly.",
      data: { retryAfterSeconds: 2 },
    });
    expect(RetryLater.headerOf(refusal)).toBe("2");
  });

  it("tells a caller who tried too often when to come back", () => {
    const refusal = RetryLater.rateLimited(17);

    expect(refusal.toJSON()).toEqual({
      defined: true,
      code: "SERVER.RATE_LIMITED",
      status: 429,
      message: "Too many attempts. Try again shortly.",
      data: { retryAfterSeconds: 17 },
    });
    expect(RetryLater.headerOf(refusal)).toBe("17");
  });
});
