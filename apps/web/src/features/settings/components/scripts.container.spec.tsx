import { ORPCError } from "@orpc/client";
import type { TrustedRepos } from "@repo/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ScriptsContainer } from "~/features/settings/scripts.container";
import { scriptRunQuery } from "~/lib/host-queries";

const host = vi.hoisted(() => ({
  trusted: vi.fn<() => Promise<unknown>>(),
  revoke: vi.fn<(input: unknown) => Promise<unknown>>(),
  notify: vi.fn<(code: string) => void>(),
}));

vi.mock("~/lib/notify", () => ({ notify: host.notify }));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    script: {
      get: () => new Promise(() => undefined),
      trusted: () => host.trusted(),
      revoke: (input: unknown) => host.revoke(input),
    },
  };
  return {
    hostPlatform: "darwin",
    orpc: createTanstackQueryUtils(client as never),
  };
});

const PLATFORM = "0190a4c0-0000-7000-8000-0000000000a1";
const WIDGET = "0190a4c0-0000-7000-8000-0000000000a2";
const DOCS = "0190a4c0-0000-7000-8000-0000000000a3";

const LAUNCH = { script: "launch", file: ".verdikt/launch.sh" } as const;
const TEARDOWN = { script: "teardown", file: ".verdikt/teardown.sh" } as const;

const TRUSTED: TrustedRepos = {
  repos: [
    { repoId: DOCS, name: "docs", scripts: [] },
    { repoId: PLATFORM, name: "platform", scripts: [LAUNCH, TEARDOWN] },
    { repoId: WIDGET, name: "widget", scripts: [LAUNCH] },
  ],
  portRangeSize: 20,
};

beforeEach(() => {
  for (const call of Object.values(host)) call.mockReset();
  host.trusted.mockResolvedValue(TRUSTED);
});

function openScripts(): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ScriptsContainer />
    </QueryClientProvider>,
  );
  return queryClient;
}

function rowOf(name: string): HTMLElement {
  const row = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name) !== null);
  if (!row) throw new Error(`no row for ${name}`);
  return row;
}

it("explains both scripts and the ports, the way the mockup does", async () => {
  openScripts();

  expect(
    await screen.findByRole("heading", { level: 1, name: "Scripts" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "Each task gets its own worktree. Two scripts in the repo prepare it and clean it up.",
    ),
  ).toBeInTheDocument();
  expect(screen.getByText(".verdikt/launch.sh")).toBeInTheDocument();
  expect(screen.getByText(".verdikt/teardown.sh")).toBeInTheDocument();
  expect(
    await screen.findByText(/the first of 20 ports of its own/u),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/PORT=\$VERDIKT_PORT docker compose up -d/u),
  ).toBeInTheDocument();
});

it("lists every repo with the scripts it trusts, and offers Revoke only where something is trusted", async () => {
  openScripts();

  await screen.findByText("platform");
  expect(rowOf("platform")).toHaveTextContent(
    "Trusted · launch.sh, teardown.sh",
  );
  expect(rowOf("widget")).toHaveTextContent("Trusted · launch.sh");
  expect(rowOf("docs")).toHaveTextContent("Not run yet");
  expect(
    within(rowOf("docs")).queryByRole("button", { name: /Revoke/u }),
  ).not.toBeInTheDocument();
});

it("shows that the trusted repositories are loading, while it explains the scripts", () => {
  host.trusted.mockReturnValue(new Promise(() => undefined));
  openScripts();

  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  expect(screen.getByText(".verdikt/launch.sh")).toBeInTheDocument();
});

it("revokes a repo at once, reads the list and the questions of its scripts again, and keeps the focus on its row", async () => {
  host.revoke.mockResolvedValue(null);
  const queryClient = openScripts();
  const asked = scriptRunQuery(
    "0190a4c0-0000-7000-8000-000000000001",
    "launch",
  ).queryKey;
  queryClient.setQueryData(asked, null as never);
  await screen.findByText("platform");
  host.trusted.mockResolvedValue({
    ...TRUSTED,
    repos: [
      TRUSTED.repos[0],
      { repoId: PLATFORM, name: "platform", scripts: [] },
      TRUSTED.repos[2],
    ],
  });

  const revoke = screen.getByRole("button", { name: "Revoke platform" });
  revoke.focus();
  fireEvent.click(revoke);

  await vi.waitFor(() => {
    expect(rowOf("platform")).toHaveTextContent("Not run yet");
  });
  expect(host.revoke).toHaveBeenCalledWith({ repoId: PLATFORM });
  expect(queryClient.getQueryState(asked)?.isInvalidated).toBe(true);
  expect(rowOf("platform")).toHaveFocus();
});

it("tells why the host refused to revoke", async () => {
  host.revoke.mockRejectedValue(new ORPCError("REPO.GONE"));
  openScripts();
  await screen.findByText("platform");

  fireEvent.click(screen.getByRole("button", { name: "Revoke widget" }));

  await vi.waitFor(() => {
    expect(host.notify).toHaveBeenCalledWith("REPO.GONE");
  });
});

it("says the trusted repositories could not be read, and still explains the scripts", async () => {
  host.trusted.mockRejectedValue(new Error("down"));
  openScripts();

  expect(
    await screen.findByText("The repositories you trust could not be read."),
  ).toBeInTheDocument();
  expect(screen.getByText(".verdikt/launch.sh")).toBeInTheDocument();
});

it("says when no repository is known yet", async () => {
  host.trusted.mockResolvedValue({ repos: [], portRangeSize: 10 });
  openScripts();

  expect(
    await screen.findByText("No repository yet. Add one from New task."),
  ).toBeInTheDocument();
});
