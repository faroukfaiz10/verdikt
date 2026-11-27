import type { DocumentList } from "@repo/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { OfferGroup } from "~/features/reader/components/files/offer-group";

const host = vi.hoisted(() => ({
  list: vi.fn<(input: unknown) => Promise<DocumentList>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = { document: { list: (input: unknown) => host.list(input) } };
  return {
    hostConnectionStatus: () => "connected",
    onHostConnectionChange: () => () => undefined,
    orpc: createTanstackQueryUtils(client as never),
  };
});

const TASK_ID = "0190a4c0-0000-7000-8000-000000000001";

function show(ready = true) {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <TooltipProvider>
          <OfferGroup
            taskId={TASK_ID}
            ready={ready}
            onAdd={vi.fn()}
            onDismiss={vi.fn()}
            onOpened={vi.fn()}
            onWarm={vi.fn()}
          />
        </TooltipProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

beforeEach(() => {
  host.list.mockReset();
});

it("titles the offers with their count, newest first as the host sends them, each aged from when the list was read", async () => {
  host.list.mockResolvedValue({
    documents: [],
    offers: [
      { path: "docs/rate-limits.md", modifiedAt: minutesAgo(2) },
      { path: "docs/b.md", modifiedAt: minutesAgo(90) },
    ],
  });
  show();

  const group = await screen.findByRole("list", {
    name: "Written outside the task folder",
  });

  expect(
    within(group)
      .getAllByRole("listitem")
      .map((card) => card.getAttribute("aria-label")),
  ).toEqual(["docs/rate-limits.md", "docs/b.md"]);
  expect(within(group).getByTitle("Open docs/b.md")).toHaveTextContent("1h");
  expect(screen.getByText("2", { exact: true })).toBeInTheDocument();
});

it("shows nothing with no offer, and asks nothing before the worktree is ready", async () => {
  host.list.mockResolvedValue({ documents: [], offers: [] });
  show(false);

  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(host.list).not.toHaveBeenCalled();
  expect(
    screen.queryByText("Written outside the task folder"),
  ).not.toBeInTheDocument();
});
