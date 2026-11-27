import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { LinkPageTemplate } from "~/link-page/link-page.template";

const OPEN =
  "verdikt://join?server=https%3A%2F%2Fverdikt.northwind.dev&token=t";

function render(organizationName: string, kind: "invite" | "reset" = "invite") {
  return new LinkPageTemplate().render({
    kind,
    organizationName,
    open: OPEN,
    alternatives: [
      { label: "Open in Verdikt Beta", href: "verdikt-beta://join" },
    ],
  });
}

function hashOf(html: string, tag: "script" | "style"): string {
  const content =
    new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(html)?.[1] ?? "";
  return `'sha256-${createHash("sha256").update(content).digest("base64")}'`;
}

describe("LinkPageTemplate", () => {
  it("invites to the organization and opens the app", () => {
    const { html } = render("Northwind");

    expect(html).toContain("<title>Join Northwind on Verdikt</title>");
    expect(html).toContain(
      `<a class="open" href="${OPEN.replaceAll("&", "&amp;")}">Open Verdikt</a>`,
    );
    expect(html).toContain(
      '<li><a href="verdikt-beta://join">Open in Verdikt Beta</a></li>',
    );
    expect(html).toContain(`window.location.href=${JSON.stringify(OPEN)};`);
  });

  it("asks for a new password on a reset link", () => {
    expect(render("Northwind", "reset").html).toContain(
      "<h1>Choose a new Verdikt password</h1>",
    );
  });

  it("asks to open a document, with no organization and no single-use note", () => {
    const { html } = new LinkPageTemplate().render({
      kind: "document",
      open: "verdikt://doc?server=s&task=t&path=plan.md",
      alternatives: [],
    });

    expect(html).toContain("<title>Open this document in Verdikt</title>");
    expect(html).toContain("<h1>Open this document in Verdikt</h1>");
    expect(html).not.toContain("This link works once");
    expect(html).not.toContain("<ul>");
  });

  it("escapes the organization name", () => {
    const { html } = render(`<img src=x onerror="alert(1)">`);

    expect(html).not.toContain("<img");
    expect(html).toContain(
      "Join &lt;img src=x onerror=&quot;alert(1)&quot;&gt; on Verdikt",
    );
  });

  it("allows only its own script and style", () => {
    const { html, contentSecurityPolicy } = render("Northwind");

    expect(contentSecurityPolicy).toBe(
      [
        "default-src 'none'",
        `script-src ${hashOf(html, "script")}`,
        `style-src ${hashOf(html, "style")}`,
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    );
  });
});
