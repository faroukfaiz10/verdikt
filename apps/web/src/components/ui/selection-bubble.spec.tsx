import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SelectionBubble } from "~/components/ui/selection-bubble";

const outside: HTMLElement[] = [];

function rect(): DOMRect {
  return new DOMRect(10, 20, 40, 16);
}

afterEach(() => {
  document.getSelection()?.removeAllRanges();
  for (const element of outside.splice(0)) element.remove();
});

describe("SelectionBubble", () => {
  it("shows nothing without an anchor", () => {
    render(
      <SelectionBubble anchor={null} onPress={() => undefined}>
        Comment
      </SelectionBubble>,
    );
    expect(
      screen.queryByRole("button", { name: "Comment" }),
    ).not.toBeInTheDocument();
  });

  it("offers its action over the selection and keeps the selection on press", () => {
    const paragraph = document.createElement("p");
    paragraph.textContent = "We limit every token.";
    outside.push(paragraph);
    document.body.append(paragraph);
    const text = document
      .createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
      .nextNode();
    if (!(text instanceof Text)) throw new Error("no text");
    act(() => {
      document.getSelection()?.setBaseAndExtent(text, 3, text, 8);
    });
    const onPress = vi.fn<() => void>();

    render(
      <SelectionBubble anchor={{ rect, context: paragraph }} onPress={onPress}>
        Comment
      </SelectionBubble>,
    );
    const button = screen.getByRole("button", { name: "Comment" });

    expect(fireEvent.mouseDown(button)).toBe(false);
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledOnce();
    expect(document.getSelection()?.toString()).toBe("limit");
  });
});
