import type { HostConnectionStatus } from "@repo/sdk/electron-client";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  BannerSlot,
  BannerSlotProvider,
} from "~/components/app-shell/banner-slot";
import { HostConnectionBanner } from "~/features/host/components/host-connection-banner";

const RECONNECTING_GRACE_MS = 2000;
const SLOW_START_MS = 10_000;
const SLOW_START_TEXT = "Verdikt is taking longer than usual to start…";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderBanner(status: HostConnectionStatus, onRestart = vi.fn()) {
  const view = render(
    <HostConnectionBanner status={status} onRestart={onRestart} />,
  );
  return {
    onRestart,
    setStatus(next: HostConnectionStatus) {
      view.rerender(
        <HostConnectionBanner status={next} onRestart={onRestart} />,
      );
    },
  };
}

function elapse(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it("shows nothing while the host is connected", () => {
  renderBanner("connected");
  elapse(SLOW_START_MS * 2);

  expect(screen.getByRole("status")).toHaveTextContent(/^$/);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("says nothing about a first start that ends in time", () => {
  const view = renderBanner("connecting");
  elapse(SLOW_START_MS - 1);
  expect(screen.queryByText(SLOW_START_TEXT)).not.toBeInTheDocument();

  view.setStatus("connected");
  elapse(SLOW_START_MS);

  expect(screen.queryByText(SLOW_START_TEXT)).not.toBeInTheDocument();
});

it("says a first start is slow once it takes longer than usual", () => {
  renderBanner("connecting");

  elapse(SLOW_START_MS);

  expect(screen.getByRole("status")).toHaveTextContent(SLOW_START_TEXT);
});

it("waits out the grace period before it says it is reconnecting", () => {
  const view = renderBanner("connected");

  view.setStatus("reconnecting");
  elapse(RECONNECTING_GRACE_MS - 1);
  expect(screen.queryByText("Reconnecting…")).not.toBeInTheDocument();

  elapse(1);

  expect(screen.getByRole("status")).toHaveTextContent("Reconnecting…");
});

it("never shows a reconnection the host recovers from within the grace period", () => {
  const view = renderBanner("connected");

  view.setStatus("reconnecting");
  elapse(RECONNECTING_GRACE_MS - 1);
  view.setStatus("connected");
  elapse(RECONNECTING_GRACE_MS);

  expect(screen.queryByText("Reconnecting…")).not.toBeInTheDocument();
});

it("starts the grace period over on each reconnection", () => {
  const view = renderBanner("connected");
  view.setStatus("reconnecting");
  elapse(RECONNECTING_GRACE_MS);
  view.setStatus("connected");

  view.setStatus("reconnecting");
  elapse(RECONNECTING_GRACE_MS - 1);

  expect(screen.queryByText("Reconnecting…")).not.toBeInTheDocument();
});

it("turns into an error with a restart button once the host is lost", () => {
  const view = renderBanner("reconnecting");

  view.setStatus("lost");

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Verdikt stopped unexpectedly several times. Your agents keep their conversations.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(view.onRestart).toHaveBeenCalledOnce();
});

it("says it is restarting right away once the user asked for it", () => {
  const view = renderBanner("lost");

  view.setStatus("restarting");

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Restarting…");
});

it("waits out the grace period when the host reconnects on its own, even after it was lost", () => {
  const view = renderBanner("lost");

  view.setStatus("reconnecting");

  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByText("Reconnecting…")).not.toBeInTheDocument();
});

it("never says host on screen, whatever the status", () => {
  const view = renderBanner("connecting");
  elapse(SLOW_START_MS);
  expect(document.body).not.toHaveTextContent(/host/i);

  for (const status of ["reconnecting", "restarting", "lost"] as const) {
    view.setStatus(status);
    elapse(SLOW_START_MS);
    expect(document.body).not.toHaveTextContent(/host/i);
  }
});

it("shows the banner in the slot of the current screen", () => {
  render(
    <BannerSlotProvider>
      <HostConnectionBanner status="lost" onRestart={vi.fn()} />
      <section aria-label="Main column">
        <BannerSlot />
      </section>
    </BannerSlotProvider>,
  );
  elapse(0);

  expect(
    within(screen.getByRole("region", { name: "Main column" })).getByRole(
      "alert",
    ),
  ).toHaveTextContent("Verdikt stopped unexpectedly several times.");
});
