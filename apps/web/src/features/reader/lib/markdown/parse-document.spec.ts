import { describe, expect, it } from "vitest";

import { parseDocument } from "~/features/reader/lib/markdown/parse-document";

const PLAN = `---
type: plan
status: ready
date: 2026-11-13
branch: alex/rate-limiting-on-the-public
commit: 4f2a9c1e7b3d5a8c0e6f1b2d9a7c4e3f5b8d0a61
---

# Plan: rate limiting on the public API

> [!NOTE]
> Ready for review. Phase 1 is implemented behind \`RATE_LIMIT_ENABLED\`; nothing is on in production yet.

We limit every API token to **100 requests per minute**, counted in Redis.

## A token over its limit gets a 429, and nobody else notices

- A token that goes over its limit gets a \`429\` with a \`Retry-After\`.
- Under the limit, the middleware adds less than 1 ms at p95.
`;

describe("parseDocument", () => {
  it("cuts plan.md into blocks whose lines point at the source, frontmatter included", () => {
    const { blocks } = parseDocument(PLAN);
    expect(blocks.map((block) => [block.kind, block.lines])).toEqual([
      ["prose", [8, 9]],
      ["callout", [10, 12]],
      ["prose", [13, 14]],
      ["prose", [15, 16]],
      ["prose", [17, 19]],
    ]);
  });

  it("gives the same lines to a document without frontmatter", () => {
    const { blocks, frontmatter } = parseDocument(
      "# Title\n\nA paragraph\non two lines.\n",
    );
    expect(frontmatter).toEqual([]);
    expect(blocks.map((block) => block.lines)).toEqual([
      [0, 1],
      [2, 4],
    ]);
  });

  it("reads the frontmatter in the order the reader shows it", () => {
    const { frontmatter } = parseDocument(
      "---\nowner: Alex\ncommit: 4f2a9c1\ntype: research\ntags:\n  - a\ndate: '2026-11-12'\n---\n# Title\n",
    );
    expect(frontmatter).toEqual([
      { key: "type", value: "research" },
      { key: "date", value: "2026-11-12" },
      { key: "commit", value: "4f2a9c1" },
      { key: "owner", value: "Alex" },
    ]);
  });

  it("leaves an unclosed frontmatter in the body", () => {
    const { frontmatter, blocks } = parseDocument("---\ntype: plan\n");
    expect(frontmatter).toEqual([]);
    expect(blocks.at(-1)?.text).toBe("type: plan");
  });

  it("anchors every heading as the mockup does, duplicates numbered", () => {
    const { blocks, outline } = parseDocument(
      "# Plan\n\n## Rollout starts in shadow mode\n\n### `src/api/public/router.ts`\n\n## Rollout starts in shadow mode\n\n#### Automated\n\n## !!!\n",
    );
    expect(blocks.map((block) => block.anchor)).toEqual([
      "plan",
      "rollout-starts-in-shadow-mode",
      "src-api-public-router-ts",
      "rollout-starts-in-shadow-mode-2",
      "automated",
      "section",
    ]);
    expect(outline).toEqual([
      { anchor: "plan", level: 1, text: "Plan", block: 0 },
      {
        anchor: "rollout-starts-in-shadow-mode",
        level: 2,
        text: "Rollout starts in shadow mode",
        block: 1,
      },
      {
        anchor: "src-api-public-router-ts",
        level: 3,
        text: "src/api/public/router.ts",
        block: 2,
      },
      {
        anchor: "rollout-starts-in-shadow-mode-2",
        level: 2,
        text: "Rollout starts in shadow mode",
        block: 3,
      },
      { anchor: "section", level: 2, text: "!!!", block: 5 },
    ]);
  });

  it("keeps the text each block shows, without its marks or an image's alt", () => {
    const { blocks } = parseDocument(
      "Some **bold** and `code`\nthen [a link](https://example.com) and ![an image](x.png).\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n",
    );
    expect(blocks.map((block) => block.text)).toEqual([
      "Some bold and code then a link and .",
      "one\ntwo",
      "a\nb\n1\n2",
    ]);
  });

  it("shows raw HTML as text", () => {
    const [block] = parseDocument('<div onclick="alert(1)">raw</div>\n').blocks;
    expect(block).toMatchObject({
      kind: "prose",
      html: "<p>&lt;div onclick=&quot;alert(1)&quot;&gt;raw&lt;/div&gt;</p>\n",
    });
  });

  it("renders a task item as a disabled checkbox", () => {
    const [block] = parseDocument("- [ ] To do\n- [x] Done\n").blocks;
    expect(block?.kind === "prose" ? block.html : "").toContain(
      '<input type="checkbox" class="task-list-item-checkbox" disabled="disabled">',
    );
    expect(block?.text).toBe("To do\nDone");
  });

  it.each(["note", "tip", "important", "warning", "caution"])(
    "reads a %s callout from its first line, its title shown with its text",
    (tone) => {
      const [block] = parseDocument(
        `Intro\n\n> [!${tone.toUpperCase()}]\n> Read this.\n`,
      ).blocks.slice(1);
      expect(block).toMatchObject({
        kind: "callout",
        tone,
        lines: [2, 4],
        text: `${tone.toUpperCase()}\nRead this.`,
      });
    },
  );

  it("keeps a code fence as text with its language label", () => {
    const { blocks } = parseDocument(
      "```ts\nconst x = 1;\n```\n\n```\nplain\n```\n\n```lisp\n(x)\n```\n",
    );
    expect(blocks).toEqual([
      expect.objectContaining({
        kind: "code",
        language: "ts",
        label: "TypeScript",
        code: "const x = 1;",
        text: "const x = 1;",
        lines: [0, 3],
      }),
      expect.objectContaining({ language: "", label: "Text", code: "plain" }),
      expect.objectContaining({ language: "lisp", label: "lisp" }),
    ]);
  });

  it("shows a four-backtick fence literally, inner fence included", () => {
    const [block] = parseDocument(
      "````md\n```ts\nconst x = 1;\n```\n````\n",
    ).blocks;
    expect(block).toMatchObject({
      kind: "code",
      label: "Markdown",
      code: "```ts\nconst x = 1;\n```",
    });
  });

  it("keeps an indented code block as plain text", () => {
    const [block] = parseDocument("    indented\n").blocks;
    expect(block).toMatchObject({
      kind: "code",
      label: "Text",
      code: "indented",
    });
  });

  it("turns a table into a table block", () => {
    const [block] = parseDocument("| a | b |\n|---|---|\n| 1 | 2 |\n").blocks;
    expect(block?.kind).toBe("table");
  });

  it("estimates heights at 680 px, with the gap the mockup puts before a block", () => {
    const { blocks } = parseDocument(
      `# Title\n\n${"word ".repeat(40)}\n\n## Part\n\n### Detail\n\n#### Minor\n\n- one\n- two\n\n> A quote\n\n---\n\n\`\`\`ts\na\nb\n\`\`\`\n\nAfter\n\n| a |\n|---|\n| 1 |\n`,
    );
    expect(blocks.map((block) => [block.gap, block.height])).toEqual([
      [0, 64],
      [18, 18 + 3 * 26],
      [44, 44 + 76],
      [10, 10 + 56],
      [10, 10 + 48],
      [12, 12 + 2 * 32],
      [20, 20 + 33 + 24],
      [20, 20 + 49],
      [20, 20 + 2 * 20 + 30],
      [20, 20 + 26],
      [20, 20 + 2 * 37],
    ]);
  });

  it("puts a long heading after a minor one, and a paragraph after an h2", () => {
    const { blocks } = parseDocument("## Part\n\nText\n\nMore\n\n### Detail\n");
    expect(blocks.map((block) => block.gap)).toEqual([0, 12, 16, 34]);
  });
});

const CHANGE = `### \`src/api/public/router.ts\`

The limiter is mounted right after \`auth()\`.

\`\`\`diff
@@ -12,7 +12,8 @@ export function createPublicRouter(deps: Deps) {
   const router = createRouter();
-  router.use(auth());
+  router.use(auth({ required: true }));
~  router.use(rateLimit(deps.redis));
   router.mount(publicRoutes(deps));
\`\`\`
`;

function kinds(text: string): string[] {
  return parseDocument(text).blocks.map((block) => block.kind);
}

function table(head: string): boolean[] | null {
  const columns = head.split("|").length - 2;
  const [block] = parseDocument(
    `${head}\n|${"---|".repeat(columns)}\n|${" x |".repeat(columns)}\n`,
  ).blocks;
  return block?.kind === "table" ? [block.wide, block.beforeAfter] : null;
}

describe("parseDocument conventions", () => {
  it("folds a path heading, its notes and its diff into one change card", () => {
    const { blocks, outline, paths } = parseDocument(`# Plan\n\n${CHANGE}`);
    expect(blocks).toHaveLength(2);
    expect(blocks[1]).toMatchObject({
      kind: "change",
      path: "src/api/public/router.ts",
      headingHtml: '<h3><span class="dir">src/api/public/</span>router.ts</h3>',
      added: 2,
      removed: 1,
      lines: [2, 14],
      anchor: "src-api-public-router-ts",
    });
    expect(outline.at(-1)).toEqual({
      anchor: "src-api-public-router-ts",
      level: 3,
      text: "src/api/public/router.ts",
      block: 1,
    });
    expect(paths).toEqual(["src/api/public/router.ts"]);
  });

  it("numbers the gutter from the hunk, a ~ line counted as added", () => {
    const [, block] = parseDocument(`# Plan\n\n${CHANGE}`).blocks;
    const diff = block?.kind === "change" ? block.diff : [];
    expect(diff.map((line) => [line.kind, line.before, line.after])).toEqual([
      ["hunk", null, null],
      ["context", 12, 12],
      ["removed", 13, null],
      ["added", null, 13],
      ["added", null, 14],
      ["context", 14, 15],
    ]);
    expect(block?.kind === "change" ? block.notesHtml : []).toEqual([
      "<p>The limiter is mounted right after <code>auth()</code>.</p>\n",
    ]);
  });

  it("takes a card with no note, or with two", () => {
    const bare = parseDocument("## package.json\n\n```diff\n+a\n```\n");
    expect(bare.blocks.map((block) => block.kind)).toEqual(["change"]);
    const two = parseDocument(
      "## package.json\n\nOne.\n\nTwo.\n\n```diff\n+a\n```\n",
    );
    expect(two.blocks).toEqual([
      expect.objectContaining({ kind: "change", lines: [0, 9] }),
    ]);
  });

  it("leaves a path heading alone when no diff follows it close enough", () => {
    expect(kinds("## package.json\n\nText.\n")).toEqual(["prose", "prose"]);
    expect(kinds("## package.json\n\n```ts\na\n```\n")).toEqual([
      "prose",
      "code",
    ]);
    expect(
      kinds("## package.json\n\nOne.\n\nTwo.\n\nThree.\n\n```diff\n+a\n```\n"),
    ).toEqual(["prose", "prose", "prose", "prose", "code"]);
    expect(kinds("## package.json\n\n- a list\n\n```diff\n+a\n```\n")).toEqual([
      "prose",
      "prose",
      "code",
    ]);
    expect(kinds("## A plan\n\n```diff\n+a\n```\n")).toEqual(["prose", "code"]);
  });

  it("marks a table wide from six columns, Before / After by its last two", () => {
    expect(table("| a | b | c | d | e | f |")).toEqual([true, false]);
    expect(table("| a | b | c | d | e |")).toEqual([false, false]);
    expect(table("| Before | After |")).toEqual([false, true]);
    expect(table("| Case | before | AFTER |")).toEqual([false, true]);
    expect(table("| After | Before |")).toEqual([false, false]);
  });

  it("aligns a text fence that draws a tree, and only that", () => {
    const trees = parseDocument(
      "```text\nsrc/\n├── a.ts\n└── b.ts\n```\n\n```\n│ x\n```\n\n```text\nplain\n```\n\n```ts\n// ├──\n```\n",
    ).blocks.map((block) => block.kind === "code" && block.tree);
    expect(trees).toEqual([true, true, false, false]);
  });

  it("turns a mermaid fence into a diagram with no text to search", () => {
    const { blocks } = parseDocument(
      "Intro\n\n```mermaid\nflowchart LR\n  A --> B\n```\n",
    );
    expect(blocks[1]).toEqual({
      kind: "diagram",
      code: "flowchart LR\n  A --> B",
      number: 1,
      lines: [2, 6],
      height: 20 + 280,
      gap: 20,
      text: "",
      anchor: null,
      units: [],
    });
  });

  it("numbers the diagrams of a document, a broken one included", () => {
    const { blocks } = parseDocument(
      "```mermaid\nflowchart LR\n```\n\n```ts\nx\n```\n\n```mermaid\nnot a diagram\n```\n\n```mermaid\nsequenceDiagram\n```\n",
    );
    expect(
      blocks.map((block) =>
        block.kind === "diagram" ? block.number : block.kind,
      ),
    ).toEqual([1, "code", 2, 3]);
  });

  it("keeps a mermaid fence that draws a tree a diagram", () => {
    const [block] = parseDocument("```mermaid\n└── a\n```\n").blocks;
    expect(block).toMatchObject({ kind: "diagram", code: "└── a" });
  });

  it("leaves a mermaid fence inside a list as part of the list", () => {
    expect(kinds("- item\n\n  ```mermaid\n  flowchart LR\n  ```\n")).toEqual([
      "prose",
    ]);
  });

  it("marks the file references and relative links, and lists their paths once", () => {
    const { blocks, paths } = parseDocument(
      "In `src/api/public/router.ts:12-30`, see `src/billing/quota.ts:8` and `src/api/public/router.ts`, not `auth()` nor `a/b`. Read [research.md](research.md), [the site](https://example.com), [a part](#rollout) and [docs](./docs/rate-limits.md#limits).\n",
    );
    const html = blocks[0]?.kind === "prose" ? blocks[0].html : "";
    expect(html).toContain(
      '<code data-path="src/api/public/router.ts" data-lines="12-30">src/api/public/<span class="nw">router.ts<span class="ln">:12-30</span></span></code>',
    );
    expect(html).toContain(
      '<code data-path="src/billing/quota.ts" data-lines="8">src/billing/<span class="nw">quota.ts<span class="ln">:8</span></span></code>',
    );
    expect(html).toContain(
      '<code data-path="src/api/public/router.ts">src/api/public/<span class="nw">router.ts</span></code>',
    );
    expect(html).toContain("<code>auth()</code>");
    expect(html).toContain("<code>a/b</code>");
    expect(html).toContain('<a data-path="research.md">research.md</a>');
    expect(html).toContain('<a href="https://example.com">');
    expect(html).toContain("<a>a part</a>");
    expect(paths).toEqual([
      "src/api/public/router.ts",
      "src/billing/quota.ts",
      "research.md",
      "docs/rate-limits.md",
    ]);
  });

  it("keeps an anchor that a heading of the document defines, even below the link", () => {
    const { blocks } = parseDocument(
      "See [rollout](#rollout), [mail](mailto:alex@example.com) and [folder](docs/).\n\n## Rollout\n",
    );
    const html = blocks[0]?.kind === "prose" ? blocks[0].html : "";
    expect(html).toContain('<a href="#rollout">rollout</a>');
    expect(html).toContain('<a href="mailto:alex@example.com">mail</a>');
    expect(html).toContain("<a>folder</a>");
  });

  it("resolves a relative link from the folder of the document", () => {
    const { paths } = parseDocument("[y](./y.md) and `y.md`\n", "docs/x/");
    expect(paths).toEqual(["docs/x/y.md", "y.md"]);
  });
});
