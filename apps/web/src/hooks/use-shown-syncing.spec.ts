import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useShownSyncing } from "~/hooks/use-shown-syncing";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderSyncing(syncing: boolean) {
  return renderHook(({ current }) => useShownSyncing(current), {
    initialProps: { current: syncing },
  });
}

function elapse(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it("keeps a short sync shown for 400 ms, so it never flickers", () => {
  const { result, rerender } = renderSyncing(false);

  rerender({ current: true });
  elapse(50);
  rerender({ current: false });
  elapse(349);
  expect(result.current).toBe(true);

  elapse(1);
  expect(result.current).toBe(false);
});

it("lets a sync longer than 400 ms end as soon as it ends", () => {
  const { result, rerender } = renderSyncing(false);

  rerender({ current: true });
  elapse(900);
  rerender({ current: false });

  expect(result.current).toBe(false);
});

it("holds a sync it mounted on for 400 ms too", () => {
  const { result, rerender } = renderSyncing(true);

  rerender({ current: false });
  elapse(399);
  expect(result.current).toBe(true);

  elapse(1);
  expect(result.current).toBe(false);
});

it("shows nothing while it never syncs", () => {
  const { result } = renderSyncing(false);

  elapse(1000);

  expect(result.current).toBe(false);
});
