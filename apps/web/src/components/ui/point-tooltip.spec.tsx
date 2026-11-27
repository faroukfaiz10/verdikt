import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PointTooltip } from "~/components/ui/point-tooltip";

const outside: HTMLElement[] = [];

function outsideElement(text: string): HTMLElement {
  const element = document.createElement("code");
  outside.push(element);
  element.textContent = text;
  element.tabIndex = 0;
  document.body.append(element);
  return element;
}

afterEach(() => {
  for (const element of outside.splice(0)) element.remove();
});

describe("PointTooltip", () => {
  it("shows nothing without an anchor", () => {
    render(<PointTooltip anchor={null}>src/a.ts</PointTooltip>);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("describes an element React did not render, and leaves the focus on it", () => {
    const anchor = outsideElement("src/a.ts:12");
    act(() => {
      anchor.focus();
    });
    render(<PointTooltip anchor={anchor}>Opens in a tab</PointTooltip>);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Opens in a tab");
    expect(anchor).toHaveAttribute("aria-describedby", tooltip.id);
    expect(anchor).toHaveAccessibleDescription("Opens in a tab");
    expect(anchor).toHaveFocus();
  });

  it("moves its description to the next anchor, and takes it away when it closes", () => {
    const first = outsideElement("a.ts");
    const second = outsideElement("b.ts");
    const { rerender } = render(
      <PointTooltip anchor={first}>About a</PointTooltip>,
    );
    rerender(<PointTooltip anchor={second}>About b</PointTooltip>);
    expect(first).not.toHaveAttribute("aria-describedby");
    expect(second).toHaveAccessibleDescription("About b");
    rerender(<PointTooltip anchor={null}>About b</PointTooltip>);
    expect(second).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("keeps the description the anchor already had, and gives it back", () => {
    const hint = outsideElement("Press Enter to open");
    hint.id = "hint";
    const anchor = outsideElement("src/a.ts");
    anchor.setAttribute("aria-describedby", "hint");
    const { rerender } = render(
      <PointTooltip anchor={anchor}>Opens in a tab</PointTooltip>,
    );
    const tooltip = screen.getByRole("tooltip");
    expect(anchor).toHaveAttribute("aria-describedby", `hint ${tooltip.id}`);
    expect(anchor).toHaveAccessibleDescription(
      "Press Enter to open Opens in a tab",
    );
    rerender(<PointTooltip anchor={null}>Opens in a tab</PointTooltip>);
    expect(anchor).toHaveAttribute("aria-describedby", "hint");
  });
});
