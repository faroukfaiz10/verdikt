import { act, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { beforeEach, expect, it, vi } from "vitest";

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
  vi.resetModules();
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
  return () => {
    vi.unstubAllGlobals();
  };
});

async function renderFreshTooltip() {
  const ui = await import("~/components/ui/tooltip");
  return render(
    <ui.TooltipProvider>
      <ui.Tooltip>
        <ui.TooltipTrigger asChild>
          <button type="button" aria-label="Hide sidebar">
            Hide
          </button>
        </ui.TooltipTrigger>
        <ui.TooltipContent>Hide sidebar ⌘B</ui.TooltipContent>
      </ui.Tooltip>
    </ui.TooltipProvider>,
  );
}

it("renders the trigger's own element and no tooltip before the tooltip is loaded", async () => {
  await renderFreshTooltip();
  const trigger = screen.getByRole("button", { name: "Hide sidebar" });

  expect(trigger).toHaveTextContent("Hide");
  expect(trigger).toHaveAttribute("data-slot", "tooltip-trigger");
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

it("shows the tooltip of a trigger focused before the tooltip loaded, on the same focused element", async () => {
  await renderFreshTooltip();
  const trigger = screen.getByRole("button", { name: "Hide sidebar" });

  act(() => {
    trigger.focus();
  });

  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Hide sidebar ⌘B",
  );
  expect(screen.getByRole("button", { name: "Hide sidebar" })).toBe(trigger);
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute(
    "aria-describedby",
    screen.getByRole("tooltip").id,
  );
});

it("hands the trigger's element to the ref the caller gives", async () => {
  const ui = await import("~/components/ui/tooltip");
  const ref = React.createRef<HTMLButtonElement>();
  render(
    <ui.TooltipProvider>
      <ui.Tooltip>
        <ui.TooltipTrigger ref={ref}>Hide</ui.TooltipTrigger>
        <ui.TooltipContent>Hide sidebar ⌘B</ui.TooltipContent>
      </ui.Tooltip>
    </ui.TooltipProvider>,
  );

  expect(ref.current).toBe(screen.getByRole("button", { name: "Hide" }));
});

it("loads the tooltip on its own after the page opens, where the browser has no idle callback", async () => {
  vi.stubGlobal("requestIdleCallback", undefined);
  await renderFreshTooltip();
  const trigger = screen.getByRole("button", { name: "Hide sidebar" });

  await vi.waitFor(
    () => {
      expect(trigger).toHaveAttribute("data-state", "closed");
    },
    { timeout: 3000 },
  );
});

it("shows the tooltip's content with the context set around the tooltip", async () => {
  const ui = await import("~/components/ui/tooltip");
  const Shortcut = React.createContext("no context");
  function ShortcutLabel() {
    return <span>{React.use(Shortcut)}</span>;
  }
  render(
    <ui.TooltipProvider>
      <Shortcut value="⌘B">
        <ui.Tooltip>
          <ui.TooltipTrigger>Hide</ui.TooltipTrigger>
          <ui.TooltipContent>
            Hide sidebar <ShortcutLabel />
          </ui.TooltipContent>
        </ui.Tooltip>
      </Shortcut>
    </ui.TooltipProvider>,
  );

  act(() => {
    screen.getByRole("button", { name: "Hide" }).focus();
  });

  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Hide sidebar ⌘B",
  );
});

it("shows the tooltip of a trigger hovered before the tooltip loaded, after its delay", async () => {
  await renderFreshTooltip();
  const trigger = screen.getByRole("button", { name: "Hide sidebar" });

  fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
  fireEvent.pointerMove(trigger, { pointerType: "mouse" });

  expect(
    await screen.findByRole("tooltip", {}, { timeout: 2000 }),
  ).toHaveTextContent("Hide sidebar ⌘B");
  expect(screen.getByRole("button", { name: "Hide sidebar" })).toBe(trigger);
});
