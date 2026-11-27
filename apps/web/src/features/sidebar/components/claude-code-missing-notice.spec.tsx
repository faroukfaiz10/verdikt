import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { ClaudeCodeMissingNotice } from "~/features/sidebar/components/claude-code-missing-notice";

async function renderNotice() {
  const rootRoute = createRootRoute();
  const home = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: ClaudeCodeMissingNotice,
  });
  const firstLaunch = createRoute({
    getParentRoute: () => rootRoute,
    path: "/first-launch",
    component: () => <p>First launch</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([home, firstLaunch]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByText("Claude Code not found");
}

it("says Claude Code was not found and what can still be done", async () => {
  await renderNotice();

  expect(screen.getByText(/You can read and comment\./)).toBeInTheDocument();
});

it("leads to First launch from Install it", async () => {
  await renderNotice();

  fireEvent.click(screen.getByRole("link", { name: "Install it" }));

  expect(await screen.findByText("First launch")).toBeInTheDocument();
});
