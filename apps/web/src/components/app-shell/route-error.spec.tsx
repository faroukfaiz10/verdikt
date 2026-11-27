import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { RouteError } from "~/components/app-shell/route-error";

it("shows a generic message and loads the page again on retry", async () => {
  let attempts = 0;
  const rootRoute = createRootRoute({
    loader: () => {
      attempts += 1;
      if (attempts === 1) throw new Error("host exploded at 0x1234");
    },
    component: () => <p>Loaded</p>,
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory(),
    defaultErrorComponent: RouteError,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  expect(
    await screen.findByText("This page could not load"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/0x1234/)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  expect(await screen.findByText("Loaded")).toBeInTheDocument();
  expect(attempts).toBe(2);
});
