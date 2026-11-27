import { describe, expect, it } from "vitest";

import { LinkTokenVO } from "~/accounts/domain/link/link-token.vo";

describe("LinkTokenVO", () => {
  it("mints 32 random bytes in base64url, a new one each time", () => {
    const first = LinkTokenVO.mint();
    const second = LinkTokenVO.mint();

    expect(first.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(first.value).not.toBe(second.value);
  });

  it("keeps only the sha256 of the token, in hex", () => {
    const token = new LinkTokenVO({ value: "A".repeat(43) });

    expect(token.hash()).toBe(
      "0f007385b6f9d4b7eeb2748605afe1a984a0a3bfa3f014d09e2a784ce9e5cd1a",
    );
  });

  it.each([
    ["too short", "A".repeat(42)],
    ["too long", "A".repeat(44)],
    ["with a character outside base64url", `${"A".repeat(42)}+`],
  ])("refuses a token %s", (_case, value) => {
    expect(() => new LinkTokenVO({ value })).toThrow(/base64url/);
  });
});
