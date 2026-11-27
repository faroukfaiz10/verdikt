import type { Card } from "@repo/sdk";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { BoardCard } from "~/features/board/components/board-card";
import { useBoardWrites } from "~/features/board/stores/board";

const NOW = new Date("2026-11-25T12:00:00.000Z");

function card(changes: Partial<Card>): Card {
  return {
    taskId: "t-1",
    memberId: "lea",
    title: "Fix the login redirect",
    documents: 3,
    openComments: 0,
    changedAt: "2026-11-25T11:56:00.000Z",
    ...changes,
  };
}

function lay(laid: Card): void {
  const { result, unmount } = renderHook(() => useBoardWrites());
  act(() => {
    result.current.replace({
      members: [{ id: "lea", name: "Léa Moreau", you: false }],
      cards: [laid],
    });
  });
  unmount();
}

async function renderCard({
  mine = false,
  taskId = "t-1",
}: { mine?: boolean; taskId?: string } = {}) {
  const rootRoute = createRootRoute({
    component: () => (
      <main aria-label="Board">
        <BoardCard taskId={taskId} mine={mine} />
      </main>
    ),
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: "/board" }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/board/tasks/$taskId",
      }),
      createRoute({ getParentRoute: () => rootRoute, path: "/tasks/$taskId" }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/board"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("main", { name: "Board" });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

it("shows the title, the documents and the age of a card", async () => {
  lay(card({}));
  await renderCard();

  const link = screen.getByRole("link");
  expect(link).toHaveTextContent("Fix the login redirect");
  expect(link).toHaveTextContent("3 documents");
  expect(screen.getByTitle("Last modified")).toHaveTextContent("4m");
});

it("says document in the singular for one", async () => {
  lay(card({ documents: 1 }));
  await renderCard();

  expect(screen.getByRole("link")).toHaveTextContent("1 document");
  expect(screen.getByRole("link")).not.toHaveTextContent("1 documents");
});

it("shows open comments only when there are some", async () => {
  lay(card({ openComments: 0 }));
  await renderCard();

  expect(
    screen.queryByRole("img", { name: /open comment/u }),
  ).not.toBeInTheDocument();
});

it("counts the open comments", async () => {
  lay(card({ openComments: 2 }));
  await renderCard();

  expect(
    screen.getByRole("img", { name: "2 open comments" }),
  ).toHaveTextContent("2");
});

it("gives the day instead of the age from two days on", async () => {
  lay(card({ changedAt: "2026-11-13T09:00:00.000Z" }));
  await renderCard();

  expect(screen.getByTitle("Last modified")).toHaveTextContent("13 Nov");
});

it("leads a colleague's card to the member task screen", async () => {
  lay(card({}));
  await renderCard();

  expect(screen.getByRole("link")).toHaveAttribute("href", "/board/tasks/t-1");
});

it("leads my own card to my task screen", async () => {
  lay(card({}));
  await renderCard({ mine: true });

  expect(screen.getByRole("link")).toHaveAttribute("href", "/tasks/t-1");
});

it("renders nothing for a card the board no longer holds", async () => {
  lay(card({}));
  await renderCard({ taskId: "t-gone" });

  expect(screen.getByRole("main", { name: "Board" })).toBeEmptyDOMElement();
});
