import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type { EngineRequest } from "~/features/reader/lib/engine/engine-protocol";
import {
  countMatches,
  foldQuery,
  foldText,
} from "~/features/reader/lib/find/match";
import {
  type HighlightRegistry,
  paintMatches,
} from "~/features/reader/lib/find/paint";
import { rowParts } from "~/features/reader/lib/find/parts";
import { parseDocument } from "~/features/reader/lib/markdown/parse-document";
import type { ReaderLinks } from "~/features/reader/lib/reader-document";

const DOCUMENT = `---
type: plan
status: ready
commit: 4f2a9c1e7b3d5a8c0e6f1b2d9a7c4e3f5b8d0a61
---

# Plan: rate limiting on the public API

> [!NOTE]
> Ready for review. Phase 1 is **implemented** behind \`RATE_LIMIT_ENABLED\`; see [the notes](notes.md) and ![the diagram](x.png) here.

We limit every API token to **100 requests per minute**, counted in Redis, and we tell clients where they stand.

## A fixed window per token is enough

| Option | Redis keys per token | Cost |
| --- | ---: | --- |
| **Fixed window** | 1 | 1 round trip |
| Sliding window counter | 2 | pipelined |

- [x] Unit tests pass: \`pnpm test\`
- [ ] Types check: the rate of types
  - nested item with the rate

\`\`\`text
src/api/public/
├── router.ts                  mounts the limiter after auth()
\`\`\`

\`\`\`ts
const limit = 100; // the limit
\`\`\`

\`\`\`mermaid
graph TD
  A[the rate] --> B[the limit]
\`\`\`

### src/api/public/router.ts

Mounts the limiter, the rate limiter.

\`\`\`diff
@@ -1,3 +1,4 @@
 import { auth } from "./auth";
-export const router = build();
+export const router = build(limit());
+// the rate limit
\`\`\`

<div onclick="steal()">Raw the rate HTML stays text</div>
`;

const LINKS: ReaderLinks = {
  resolvePaths: () => Promise.resolve(new Map()),
  onOpenPath: () => undefined,
  onOpenLink: () => undefined,
  editorName: "Zed",
};

const QUERIES = [
  "e",
  "a",
  "the",
  "rate",
  "limit",
  "redis",
  "1",
  "ready",
  "the rate",
  "src",
  "+",
  "round trip",
  "types check",
  "router",
  "note",
  "ts",
];

class FakeWorker extends EventTarget {
  private readonly handle = createEngineHandler();

  public postMessage(request: EngineRequest): void {
    void this.handle(request).then((reply) => {
      this.dispatchEvent(new MessageEvent("message", { data: reply.response }));
    });
  }

  public terminate(): void {}
}

function recorder() {
  const painted = new Map<string, readonly AbstractRange[]>();
  const registry: HighlightRegistry = {
    set: (name, ranges) => {
      painted.set(name, ranges);
    },
    clear: (name) => {
      painted.delete(name);
    },
  };
  return { painted, registry };
}

beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(8000);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(900);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(52);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mismatchesOf({
  element,
  index,
  part,
}: {
  element: HTMLElement;
  index: number;
  part: string;
}): string[] {
  return QUERIES.flatMap((query) => {
    const { painted, registry } = recorder();
    paintMatches({
      rows: [{ row: index, element, limit: Number.MAX_SAFE_INTEGER }],
      query,
      current: null,
      registry,
    });
    const expected = countMatches(foldText(part), foldQuery(query));
    const drawn = painted.get("reader-find")?.length ?? 0;
    return drawn === expected
      ? []
      : [`${query}: painted ${drawn}, counted ${expected} in ${part}`];
  });
}

describe("what a rendered block paints", () => {
  it("holds as many ranges as the worker counts, for every kind of block", async () => {
    const { BlockView } =
      await import("~/features/reader/components/markdown/block-view");
    const { FrontmatterBlock } =
      await import("~/features/reader/components/markdown/frontmatter-block");
    const parsed = parseDocument(DOCUMENT);
    const parts = rowParts(parsed);
    const offset = parts.length - parsed.blocks.length;
    const kinds = new Set<string>();
    const mismatches: string[] = [];

    const { unmount } = render(
      <div data-testid="row">
        <FrontmatterBlock fields={parsed.frontmatter} />
      </div>,
    );
    mismatches.push(
      ...mismatchesOf({
        element: screen.getByTestId("row"),
        index: 0,
        part: parts[0] ?? "",
      }),
    );
    unmount();

    for (const [index, block] of parsed.blocks.entries()) {
      if (block.kind === "diagram") continue;
      kinds.add(block.kind);
      const view = render(
        <div data-testid="row">
          <BlockView
            block={block}
            name="plan.md"
            fingerprint="plan@1"
            index={index}
            targets={new Map()}
            links={LINKS}
          />
        </div>,
      );
      mismatches.push(
        ...mismatchesOf({
          element: screen.getByTestId("row"),
          index: index + offset,
          part: parts[index + offset] ?? "",
        }),
      );
      view.unmount();
    }

    expect([...kinds].toSorted()).toEqual([
      "callout",
      "change",
      "code",
      "prose",
      "table",
    ]);
    expect(mismatches).toEqual([]);
  });
});

function rowOf(html: string): HTMLElement {
  render(
    <div data-testid="painted" dangerouslySetInnerHTML={{ __html: html }} />,
  );
  return screen.getByTestId("painted");
}

describe("paintMatches", () => {
  it("finds a match cut by an element, and paints the current one apart", () => {
    const element = rowOf("<p>Use <strong>Re</strong>dis, then redis.</p>");
    const { painted, registry } = recorder();

    const current = paintMatches({
      rows: [{ row: 4, element, limit: 9 }],
      query: "REDIS",
      current: { row: 4, occurrence: 1 },
      registry,
    });

    expect(painted.get("reader-find")).toHaveLength(1);
    expect(painted.get("reader-find-current")).toHaveLength(1);
    expect(current?.toString()).toBe("redis");
  });

  it("never paints more than the worker counted", () => {
    const element = rowOf("<p>redis redis redis</p>");
    const { painted, registry } = recorder();

    paintMatches({
      rows: [{ row: 0, element, limit: 2 }],
      query: "redis",
      current: null,
      registry,
    });

    expect(painted.get("reader-find")).toHaveLength(2);
  });

  it("skips the chrome and a match across two blocks", () => {
    const element = rowOf(
      "<p>redis</p><p>limit</p><button>redis</button><span aria-hidden='true'>redis</span><span data-find-skip=''>redis</span>",
    );
    const { painted, registry } = recorder();

    paintMatches({
      rows: [{ row: 0, element, limit: 9 }],
      query: "redis",
      current: null,
      registry,
    });
    paintMatches({
      rows: [{ row: 0, element, limit: 9 }],
      query: "redis limit",
      current: null,
      registry,
    });

    expect(painted.has("reader-find")).toBe(false);
  });

  it("clears both highlights for an empty query", () => {
    const element = rowOf("<p>redis</p>");
    const { painted, registry } = recorder();
    painted.set("reader-find", []);
    painted.set("reader-find-current", []);

    paintMatches({
      rows: [{ row: 0, element, limit: 9 }],
      query: " ",
      current: null,
      registry,
    });

    expect(painted.size).toBe(0);
  });
});
