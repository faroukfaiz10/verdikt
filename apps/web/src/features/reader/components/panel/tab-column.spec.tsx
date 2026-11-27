import type { CommentThreadList, FileRead } from "@repo/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { DocumentComments } from "~/features/comments/components/thread/document-comments";
import { CommentsSlotProvider } from "~/features/reader/components/panel/comments-slot";
import { TabReader } from "~/features/reader/components/panel/tab-reader";
import { createEngineHandler } from "~/features/reader/lib/engine/engine-handler";
import type { EngineRequest } from "~/features/reader/lib/engine/engine-protocol";
import type { ReaderLinks } from "~/features/reader/lib/reader-document";

const host = vi.hoisted(() => ({
  listThreads: vi.fn<(input: unknown) => Promise<CommentThreadList>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    team: { documentPath: () => Promise.resolve({ path: null }) },
    task: { list: () => new Promise(() => undefined) },
    server: { get: () => Promise.resolve({ connection: null }) },
    document: {
      list: () => new Promise(() => undefined),
      readFile: () => Promise.resolve(planFile()),
    },
    comment: {
      listThreads: (input: unknown) => host.listThreads(input),
      author: () => new Promise(() => undefined),
    },
    sync: {
      mode: () => Promise.resolve({ mode: "organisation" }),
    },
    openIn: {
      list: () => Promise.resolve({ items: [], detected: true }),
      openFile: () => Promise.resolve({ name: "Zed" }),
    },
  };
  return {
    hostPlatform: "darwin",
    onShortcut: () => () => undefined,
    orpc: createTanstackQueryUtils(client as never),
    documentFrameUrl: null,
  };
});

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNavigate: () => vi.fn(),
}));

const TASK_ID = "0190a4c0-0000-7000-8000-000000000001";
const PLAN = "# Plan\n\nThe window is short.\n";
const QUOTE = 'Comment thread on "is short"';

const LINKS: ReaderLinks = {
  resolvePaths: () => Promise.resolve(new Map()),
  onOpenPath: () => undefined,
  onOpenLink: () => undefined,
  editorName: "Zed",
};

class FakeWorker extends EventTarget {
  private readonly handle = createEngineHandler();

  public postMessage(request: EngineRequest): void {
    void this.handle(request).then((reply) => {
      this.dispatchEvent(new MessageEvent("message", { data: reply.response }));
    });
  }

  public terminate(): void {
    return;
  }
}

class FakeHighlight {
  public priority = 0;
  public readonly ranges: readonly AbstractRange[];

  public constructor(...ranges: AbstractRange[]) {
    this.ranges = ranges;
  }
}

function planFile(): FileRead {
  return {
    kind: "markdown",
    size: PLAN.length,
    modifiedAt: "2026-11-15T09:00:00.000Z",
    content: PLAN,
    fingerprint: `plan.md@${PLAN.length}`,
    tooLarge: false,
  };
}

function readerWidth(width: number): void {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
}

function tabOf(view: "rendered" | "source") {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TooltipProvider>
        <CommentsSlotProvider value={<DocumentComments />}>
          <TabReader
            taskId={TASK_ID}
            path="plan.md"
            listing={null}
            source={{ kind: "task" }}
            onAddDocument={() => undefined}
            shown
            focusOnShow={false}
            place={{ view, lines: null, at: null }}
            links={LINKS}
            column
            actions={{
              close: () => undefined,
              move: () => undefined,
              toggleFullPage: () => undefined,
              showFullPage: () => undefined,
              setView: () => undefined,
              clearLines: () => undefined,
              followAnchor: () => undefined,
              toggleColumn: () => undefined,
            }}
          />
        </CommentsSlotProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  host.listThreads.mockResolvedValue({
    threads: [
      {
        id: "0190a4c0-0000-7000-8000-000000000071",
        taskId: TASK_ID,
        path: "plan.md",
        anchor: {
          unit: "block",
          exact: "is short",
          prefix: null,
          suffix: null,
        },
        createdAt: "2026-11-20T10:00:00.000Z",
        resolvedAt: null,
        comments: [
          {
            id: "0190a4c0-0000-7000-8000-0000000000c1",
            author: { id: "0190a4c0-0000-7000-8000-0000000000a1", name: "Ada" },
            body: "Is it?",
            createdAt: "2026-11-20T10:00:00.000Z",
            editedAt: null,
            deleted: false,
          },
        ],
      },
    ],
  });
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [DOMRect.fromRect({ x: 0, y: 0, width: 40, height: 16 })],
  });
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("CSS", { highlights: new Map() });
  vi.stubGlobal("Highlight", FakeHighlight);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
  readerWidth(900);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.index === undefined ? 800 : 20;
    },
  );
});

afterEach(() => {
  Reflect.deleteProperty(Range.prototype, "getClientRects");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  host.listThreads.mockReset();
});

it("puts the threads in a column beside a wide rendered document", async () => {
  render(tabOf("rendered"));

  const column = await screen.findByRole("complementary", { name: "Comments" });
  expect(
    await within(column).findByRole("article", { name: QUOTE }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Comment column" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.queryByRole("button", { name: "1 comment on this passage" }),
  ).not.toBeInTheDocument();
});

it("keeps the threads on a reader narrower than the column needs, and offers no button", async () => {
  readerWidth(719);
  render(tabOf("rendered"));

  expect(
    await screen.findByRole("button", { name: "1 comment on this passage" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Comment column" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("complementary", { name: "Comments" }),
  ).not.toBeInTheDocument();
});

it("reads the 720 px threshold on the whole reader, contents rail included, not on the document beside it", async () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    function (this: HTMLElement) {
      return this.getAttribute("role") === "document" ? 684 : 720;
    },
  );
  render(tabOf("rendered"));

  expect(
    await screen.findByRole("button", { name: "Comment column" }),
  ).toBeInTheDocument();
});

it("offers no column in the Source view", async () => {
  render(tabOf("source"));

  await screen.findByRole("document", { name: "plan.md, source" });
  await waitFor(() => {
    expect(host.listThreads).toHaveBeenCalled();
  });
  expect(
    screen.queryByRole("button", { name: "Comment column" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("complementary", { name: "Comments" }),
  ).not.toBeInTheDocument();
});
