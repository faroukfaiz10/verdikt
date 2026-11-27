import { describe, expect, it } from "vitest";

import { RequestPath } from "~/http-logging/request-path";

describe("RequestPath", () => {
  it.each([
    ["/invite/k7Qm2x9RtVbA4nLp", "/invite/[redacted]"],
    ["/reset/Zp4cW8sJ1uYd6HqE/more", "/reset/[redacted]/more"],
    ["Cannot GET /invite/abc/def", "Cannot GET /invite/[redacted]/def"],
    ["/health", "/health"],
    ["/api/v1/links/inspect", "/api/v1/links/inspect"],
  ])("writes %s as %s", (raw, redacted) => {
    expect(RequestPath.redact(raw)).toBe(redacted);
  });

  it("drops the query and masks the token of a request URL", () => {
    expect(RequestPath.of("/invite/abc?utm=mail")).toBe("/invite/[redacted]");
  });

  it("has no path for a request without a URL", () => {
    expect(RequestPath.of(undefined)).toBeNull();
  });
});
