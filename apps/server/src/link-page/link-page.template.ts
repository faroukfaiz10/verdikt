import { createHash } from "node:crypto";

export type AccessLinkPageKind = "invite" | "reset";

export interface LinkPageOption {
  label: string;
  href: string;
}

export interface LinkPageLinks {
  open: string;
  alternatives: readonly LinkPageOption[];
}

export type LinkPageContent = LinkPageLinks &
  (
    | { kind: AccessLinkPageKind; organizationName: string }
    | { kind: "document" }
  );

export interface RenderedLinkPage {
  html: string;
  contentSecurityPolicy: string;
}

const STYLE = `
:root{color-scheme:light dark;--background:oklch(1 0 0);--foreground:oklch(0.145 0 0);--muted-foreground:oklch(0.5 0 0);--border:oklch(0.915 0 0);--brand:oklch(0.5 0.095 228);--brand-foreground:oklch(0.985 0 0)}
@media (prefers-color-scheme:dark){:root{--background:oklch(0.145 0 0);--foreground:oklch(0.97 0 0);--muted-foreground:oklch(0.708 0 0);--border:oklch(0.27 0 0);--brand:oklch(0.86 0.085 222);--brand-foreground:oklch(0.17 0.02 222)}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--background);color:var(--foreground);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:420px}
.brand{margin:0 0 32px;font-weight:600;letter-spacing:-0.01em}
h1{margin:0 0 8px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-0.015em}
p{margin:0 0 16px;color:var(--muted-foreground)}
.open{display:inline-block;margin:8px 0 16px;padding:8px 16px;border-radius:8px;background:var(--brand);color:var(--brand-foreground);font-weight:500;text-decoration:none}
.open:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
ul{margin:0 0 24px;padding:0;list-style:none}
li a{color:var(--foreground)}
footer{padding-top:16px;border-top:1px solid var(--border);font-size:13px}
footer p{margin:0 0 4px}
`.trim();

function titleOf(content: LinkPageContent): string {
  if (content.kind === "document") {
    return "Open this document in Verdikt";
  }
  return content.kind === "invite"
    ? `Join ${content.organizationName} on Verdikt`
    : "Choose a new Verdikt password";
}

function escaped(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sha256(source: string): string {
  return `'sha256-${createHash("sha256").update(source).digest("base64")}'`;
}

export class LinkPageTemplate {
  public render(content: LinkPageContent): RenderedLinkPage {
    const script = `window.location.href=${JSON.stringify(content.open)};`;
    const title = escaped(titleOf(content));
    const alternatives = content.alternatives
      .map(
        (option) =>
          `<li><a href="${escaped(option.href)}">${escaped(option.label)}</a></li>`,
      )
      .join("");
    const html = [
      "<!doctype html>",
      '<html lang="en">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<meta name="referrer" content="no-referrer">',
      '<meta name="robots" content="noindex">',
      `<title>${title}</title>`,
      `<style>${STYLE}</style>`,
      "</head>",
      "<body>",
      "<main>",
      '<p class="brand">Verdikt</p>',
      `<h1>${title}</h1>`,
      "<p>Opening Verdikt… If nothing happens, click Open Verdikt.</p>",
      `<a class="open" href="${escaped(content.open)}">Open Verdikt</a>`,
      alternatives === "" ? "" : `<ul>${alternatives}</ul>`,
      "<footer>",
      "<p>Install Verdikt first if you do not have it, then open this link again.</p>",
      content.kind === "document"
        ? ""
        : "<p>This link works once. Opening this page does not use it.</p>",
      "</footer>",
      "</main>",
      `<script>${script}</script>`,
      "</body>",
      "</html>",
    ].join("\n");
    return {
      html,
      contentSecurityPolicy: [
        "default-src 'none'",
        `script-src ${sha256(script)}`,
        `style-src ${sha256(STYLE)}`,
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    };
  }
}
