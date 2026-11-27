import { describe, expect, it } from "vitest";

import { withFrameAgent } from "~/features/reader/lib/html/frame-document";

describe("withFrameAgent", () => {
  it("puts the agent after the doctype, so the page keeps its mode", () => {
    const out = withFrameAgent("<!DOCTYPE html><html><body>x</body></html>");

    expect(out.startsWith("<!DOCTYPE html><script>")).toBe(true);
    expect(out.endsWith("<html><body>x</body></html>")).toBe(true);
  });

  it("puts the agent first when there is no doctype, and holds no closing script tag", () => {
    const out = withFrameAgent("<p>x</p>");

    expect(out.startsWith("<script>(")).toBe(true);
    expect(out.indexOf("</script")).toBe(
      out.length - "</script><p>x</p>".length,
    );
    expect(out.endsWith("</script><p>x</p>")).toBe(true);
  });
});
