import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ToasterMount } from "~/components/app-shell/toaster-mount";
import { toast } from "~/components/ui/sonner";
import { ClaudeCodeContainer } from "~/features/settings/claude-code.container";

const host = vi.hoisted(() => ({
  set: vi.fn<(choice: unknown) => Promise<null>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    preference: {
      get: () => Promise.resolve({ effort: "high" }),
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

function renderSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ClaudeCodeContainer />
      <ToasterMount />
    </QueryClientProvider>,
  );
}

it("offers the five efforts, checks the default one and keeps the one picked", async () => {
  host.set.mockResolvedValue(null);
  renderSection();

  expect(await screen.findByRole("radio", { name: "High" })).toBeChecked();
  expect(
    screen.getAllByRole("radio").map((radio) => radio.getAttribute("value")),
  ).toEqual(["low", "medium", "high", "xhigh", "max"]);
  fireEvent.click(screen.getByRole("radio", { name: "Extra high" }));

  await vi.waitFor(() => {
    expect(host.set).toHaveBeenCalledWith({ name: "effort", value: "xhigh" });
  });
});

it("says that a new session starts with it, and that New task can change it for one launch", async () => {
  renderSection();

  expect(
    await screen.findByText(
      "New task and New session start with it. Picking another one there holds for that session only.",
    ),
  ).toBeInTheDocument();
});

it("says a refused effort was not saved, and puts the default one back", async () => {
  host.set.mockRejectedValueOnce(new Error("refused"));
  renderSection();

  fireEvent.click(await screen.findByRole("radio", { name: "Max" }));

  expect(
    await screen.findByText("Couldn't save your change"),
  ).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "High" })).toBeChecked();
});
