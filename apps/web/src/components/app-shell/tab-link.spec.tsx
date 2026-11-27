import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TabLink, TabOpenedProvider } from "~/components/app-shell/tab-link";

const PLAN = ".verdikt/tasks/fix-the-login/plan.md";

async function openAt(search: string, onOpened: (() => void) | null) {
  const link = <TabLink path={PLAN}>plan.md</TabLink>;
  const router = createRouter({
    routeTree: createRootRoute({
      component: () =>
        onOpened === null ? (
          link
        ) : (
          <TabOpenedProvider onOpened={onOpened}>{link}</TabOpenedProvider>
        ),
    }),
    history: createMemoryHistory({ initialEntries: [`/${search}`] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: "plan.md" });
  return router;
}

it("opens its file in a tab, in place of the history entry, and says so", async () => {
  const onOpened = vi.fn<() => void>();
  const router = await openAt("?view=list", onOpened);

  fireEvent.click(screen.getByRole("link", { name: "plan.md" }));

  await vi.waitFor(() => {
    expect(router.state.location.search).toEqual({
      view: "list",
      tabs: [PLAN],
      doc: PLAN,
    });
  });
  expect(router.history.length).toBe(1);
  expect(onOpened).toHaveBeenCalledTimes(1);
});

it("says it opened its tab even when that tab is already the one on display", async () => {
  const onOpened = vi.fn<() => void>();
  const tabs = encodeURIComponent(JSON.stringify([PLAN]));
  await openAt(`?tabs=${tabs}&doc=${encodeURIComponent(PLAN)}`, onOpened);

  fireEvent.click(screen.getByRole("link", { name: "plan.md" }));

  expect(onOpened).toHaveBeenCalledTimes(1);
});

it("opens its tab with no shell around it to tell", async () => {
  const router = await openAt("", null);

  fireEvent.click(screen.getByRole("link", { name: "plan.md" }));

  await vi.waitFor(() => {
    expect(router.state.location.search).toMatchObject({ doc: PLAN });
  });
});
