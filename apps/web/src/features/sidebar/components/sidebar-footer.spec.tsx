import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, it } from "vitest";

import {
  SidebarFooter,
  type SidebarFooterStatus,
} from "~/features/sidebar/components/sidebar-footer";

async function renderFooter(props: ComponentProps<typeof SidebarFooter>) {
  const rootRoute = createRootRoute();
  const home = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <SidebarFooter {...props} />,
  });
  const organization = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings/organization",
    component: () => <p>Organization settings</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([home, organization]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("contentinfo");
}

function connected(status: SidebarFooterStatus | null) {
  return renderFooter({
    mode: "connected",
    organisation: "Northwind",
    server: "verdikt.northwind.dev",
    status,
  });
}

it("says the only copy is local when solo, with the action it is given", async () => {
  await renderFooter({
    mode: "solo",
    action: <button type="button">Export</button>,
  });

  expect(screen.getByText("Only copy is local")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("shows the organisation's tile and name once connected", async () => {
  await connected({ state: "synced" });

  expect(screen.getByText("N")).toBeInTheDocument();
  expect(screen.getByText("Northwind")).toBeInTheDocument();
});

it("leads to the organization's settings", async () => {
  await connected({ state: "synced" });

  fireEvent.click(screen.getByRole("link", { name: /Northwind/ }));

  expect(await screen.findByText("Organization settings")).toBeInTheDocument();
});

it.each([
  [{ state: "syncing" } as const, "Syncing"],
  [{ state: "synced" } as const, "Synced"],
  [{ state: "offline" } as const, "Offline"],
  [{ state: "paused" } as const, "Sync paused"],
  [{ state: "uploading", percent: 38 } as const, "Uploading 38%"],
])("says the sync status %o as %s", async (status, label) => {
  await connected(status);

  expect(
    screen.getByTitle("Connected to verdikt.northwind.dev"),
  ).toHaveTextContent(label);
});

it("says no status while it is not known yet", async () => {
  await connected(null);

  expect(screen.getByText("Northwind")).toBeInTheDocument();
  expect(
    screen.queryByTitle("Connected to verdikt.northwind.dev"),
  ).not.toBeInTheDocument();
});
