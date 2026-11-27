import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TerminalPreloadContainer } from "~/features/terminal/terminal-preload.container";

const loaded = vi.hoisted(() => ({ views: 0 }));

vi.mock("~/features/terminal/components/terminal-view", () => {
  loaded.views += 1;
  return { TerminalView: () => null, terminalFontLoaded: Promise.resolve() };
});

afterEach(() => {
  vi.useRealTimers();
});

it("loads the terminal once the app is idle, before a terminal is opened", async () => {
  vi.useFakeTimers();
  render(<TerminalPreloadContainer />);

  expect(loaded.views).toBe(0);
  await vi.runAllTimersAsync();
  await vi.dynamicImportSettled();

  expect(loaded.views).toBe(1);
});
