import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import { useRememberLastPlace } from "~/hooks/use-remember-last-place";
import { recentPlaces } from "~/lib/recent-places";

function Remember() {
  useRememberLastPlace();
  return <Outlet />;
}

function mount(path: string) {
  const rootRoute = createRootRoute({ component: Remember });
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/tasks/$taskId",
        component: () => <p>My task</p>,
      }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/board/tasks/$taskId",
        staticData: { memberTask: true },
        component: () => <p>Member task</p>,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  localStorage.clear();
});

it("remembers the task I open as my last place", async () => {
  mount("/tasks/mine");
  await screen.findByText("My task");

  expect(recentPlaces()).toEqual([{ taskId: "mine", sessionId: null }]);
  expect(localStorage.getItem("verdikt:last-task")).toBe("mine");
});

it("does not remember a member's task: it is not mine to land on", async () => {
  const router = mount("/tasks/mine");
  await screen.findByText("My task");

  await act(() =>
    router.navigate({
      to: "/board/tasks/$taskId",
      params: { taskId: "theirs" },
    }),
  );
  await screen.findByText("Member task");

  expect(recentPlaces()).toEqual([{ taskId: "mine", sessionId: null }]);
  expect(localStorage.getItem("verdikt:last-task")).toBe("mine");
});
