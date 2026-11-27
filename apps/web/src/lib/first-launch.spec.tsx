import { QueryClient } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { completeFirstLaunch, guardFirstLaunch } from "~/lib/first-launch";

const host = vi.hoisted(() => ({
  get: vi.fn<() => Promise<unknown>>(),
}));

const notice = vi.hoisted(() => ({
  saveRefused: vi.fn<() => void>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = { preference: { get: () => host.get() } };
  return { orpc: createTanstackQueryUtils(client as never) };
});

vi.mock("~/lib/notify", () => ({
  notifySaveRefused: () => {
    notice.saveRefused();
  },
}));

beforeEach(() => {
  host.get.mockReset();
  notice.saveRefused.mockReset();
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function openGuardedApp(): Promise<string> {
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()(
    {},
  );
  const appRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    beforeLoad: guardFirstLaunch,
    component: () => <p>The shell</p>,
  });
  const firstLaunchRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/first-launch",
    component: () => <p>Welcome to Verdikt</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([appRoute, firstLaunchRoute]),
    history: createMemoryHistory(),
    context: {
      queryClient: new QueryClient({
        defaultOptions: { queries: { retry: false } },
      }),
    },
  });
  const view = render(<RouterProvider router={router} />);
  await screen.findByText(/The shell|Welcome to Verdikt/);
  const opened = router.state.location.pathname;
  view.unmount();
  return opened;
}

it("opens First launch in place of the shell while the first launch is pending", async () => {
  host.get.mockResolvedValue({ theme: "system", firstLaunch: "pending" });

  await expect(openGuardedApp()).resolves.toBe("/first-launch");
});

it("opens the shell once the host says the first launch is done, and asks nothing at the next opening", async () => {
  host.get.mockResolvedValue({ theme: "system", firstLaunch: "done" });

  await expect(openGuardedApp()).resolves.toBe("/");
  await expect(openGuardedApp()).resolves.toBe("/");

  expect(host.get).toHaveBeenCalledOnce();
});

it("asks the host at every opening when the storage refuses to be read or written", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage refused");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage refused");
  });
  host.get.mockResolvedValue({ theme: "system", firstLaunch: "done" });

  await expect(openGuardedApp()).resolves.toBe("/");
  await expect(openGuardedApp()).resolves.toBe("/");
  expect(() => {
    completeFirstLaunch(() => Promise.resolve());
  }).not.toThrow();

  expect(host.get).toHaveBeenCalledTimes(2);
});

it("writes the first launch once and opens the shell from then on without asking the host", async () => {
  const write = vi.fn(() => Promise.resolve());

  completeFirstLaunch(write);
  completeFirstLaunch(write);

  expect(write).toHaveBeenCalledOnce();
  await expect(openGuardedApp()).resolves.toBe("/");
  expect(host.get).not.toHaveBeenCalled();
});

it("says the change was not saved when the write is refused, and still opens the shell", async () => {
  host.get.mockResolvedValue({ theme: "system", firstLaunch: "pending" });

  completeFirstLaunch(() => Promise.reject(new Error("refused")));

  await vi.waitFor(() => {
    expect(notice.saveRefused).toHaveBeenCalledOnce();
  });
  await expect(openGuardedApp()).resolves.toBe("/");
  expect(host.get).not.toHaveBeenCalled();
});
