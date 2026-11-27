import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ExportButton } from "~/components/export-button";
import { TooltipProvider } from "~/components/ui/tooltip";

class NoResizeObserver {
  observe(): void {
    return;
  }
  unobserve(): void {
    return;
  }
  disconnect(): void {
    return;
  }
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
  return () => {
    vi.unstubAllGlobals();
  };
});

function show(placement: "footer" | "notice", pending = false) {
  const onExport = vi.fn();
  render(
    <TooltipProvider>
      <ExportButton
        placement={placement}
        pending={pending}
        onExport={onExport}
      />
    </TooltipProvider>,
  );
  return { onExport };
}

it("says Export in the footer and tells what it exports", async () => {
  const { onExport } = show("footer");

  const button = screen.getByRole("button", { name: "Export" });
  act(() => {
    button.focus();
  });
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Export a copy of your tasks and documents",
  );
  fireEvent.click(button);
  expect(onExport).toHaveBeenCalledOnce();
});

it("says Export a copy in the notice", () => {
  const { onExport } = show("notice");

  fireEvent.click(screen.getByRole("button", { name: "Export a copy" }));

  expect(onExport).toHaveBeenCalledOnce();
});

it.each([
  ["footer", "Export"],
  ["notice", "Export a copy"],
] as const)(
  "cannot be pressed in the %s while an export is written",
  (placement, name) => {
    const { onExport } = show(placement, true);

    const button = screen.getByRole("button", { name });
    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(onExport).not.toHaveBeenCalled();
  },
);
