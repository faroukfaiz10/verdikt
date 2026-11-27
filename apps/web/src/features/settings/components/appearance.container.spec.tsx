import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ToasterMount } from "~/components/app-shell/toaster-mount";
import { toast } from "~/components/ui/sonner";
import { AppearanceContainer } from "~/features/settings/appearance.container";

const host = vi.hoisted(() => ({
  set: vi.fn<(choice: unknown) => Promise<null>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    preference: {
      get: () => Promise.resolve({ theme: "system" }),
      set: (choice: unknown) => host.set(choice),
    },
  };
  return { orpc: createTanstackQueryUtils(client as never) };
});

beforeEach(() => {
  host.set.mockReset();
});

afterEach(() => {
  toast.dismiss();
});

function renderAppearance() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AppearanceContainer />
      <ToasterMount />
    </QueryClientProvider>,
  );
}

it("says a refused theme was not saved, puts the theme back, and saves it again on Try again", async () => {
  host.set.mockRejectedValueOnce(new Error("refused"));
  host.set.mockResolvedValueOnce(null);
  renderAppearance();

  fireEvent.click(await screen.findByRole("radio", { name: "Dark" }));

  expect(
    await screen.findByText("Couldn't save your change"),
  ).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "System" })).toBeChecked();

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  await vi.waitFor(() => {
    expect(host.set).toHaveBeenCalledTimes(2);
  });
  expect(host.set).toHaveBeenLastCalledWith({ name: "theme", value: "dark" });
});

it("says nothing when the theme is saved", async () => {
  host.set.mockResolvedValue(null);
  renderAppearance();

  fireEvent.click(await screen.findByRole("radio", { name: "Light" }));

  await vi.waitFor(() => {
    expect(host.set).toHaveBeenCalledOnce();
  });
  expect(
    screen.queryByText("Couldn't save your change"),
  ).not.toBeInTheDocument();
});
