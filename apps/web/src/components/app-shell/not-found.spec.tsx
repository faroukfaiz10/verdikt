import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { NotFound } from "~/components/app-shell/not-found";

it("says the page does not exist and links back home", async () => {
  const rootRoute = createRootRoute();
  const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <p>Home</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([homeRoute]),
    history: createMemoryHistory({ initialEntries: ["/missing"] }),
    defaultNotFoundComponent: NotFound,
  });
  render(<RouterProvider router={router} />);

  fireEvent.click(
    await screen.findByRole("link", { name: "Go to the home page" }),
  );

  expect(await screen.findByText("Home")).toBeInTheDocument();
});
