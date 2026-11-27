import { describe, expect, it } from "vitest";

import { cn } from "~/lib/cn";

describe("cn", () => {
  it("keeps a colour next to a text size the theme declares", () => {
    expect(cn("text-body", "text-muted-foreground")).toBe(
      "text-body text-muted-foreground",
    );
  });

  it("keeps a text size the theme declares next to a colour", () => {
    expect(cn("text-destructive", "text-label")).toBe(
      "text-destructive text-label",
    );
  });

  it("lets a later text size the theme declares replace an earlier one", () => {
    expect(cn("text-body", "text-label")).toBe("text-label");
  });

  it("lets a later colour replace an earlier one", () => {
    expect(cn("text-foreground", "text-muted-foreground")).toBe(
      "text-muted-foreground",
    );
  });
});
