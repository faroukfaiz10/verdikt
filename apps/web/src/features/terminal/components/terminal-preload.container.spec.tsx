import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TerminalPreloadContainer } from "~/features/terminal/terminal-preload.container";

const BROKEN = new Error("The chunk is gone");

vi.mock("~/lib/when-idle", () => ({
  whenIdle: (run: () => void) => {
    run();
    return () => undefined;
  },
}));

vi.mock("~/features/terminal/components/terminal-view", () => {
  throw BROKEN;
});

describe("TerminalPreloadContainer", () => {
  it("leaves a trace when the terminal fails to load ahead of time", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    render(<TerminalPreloadContainer />);
    await vi.waitFor(() => {
      expect(info).toHaveBeenCalledWith(
        "Verdikt could not load its terminal ahead of time.",
        expect.anything(),
      );
    });
  });
});
