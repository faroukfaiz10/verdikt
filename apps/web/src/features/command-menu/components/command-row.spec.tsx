import { fireEvent, render, screen } from "@testing-library/react";
import { Folder } from "lucide-react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Command, CommandList } from "~/components/ui/command";
import { CommandRow } from "~/features/command-menu/components/command-row";
import type { MenuItem } from "~/features/command-menu/lib/sources";

const ARCHIVED_ROW: MenuItem = {
  id: "archived:task:a1",
  icon: Folder,
  name: { text: "Rate card export", marks: [] },
  context: null,
  end: { kind: "note", text: "Archived" },
  disabled: false,
  faded: true,
  run: () => Promise.resolve("navigated"),
};

const scrollIntoView = Object.getOwnPropertyDescriptor(
  Element.prototype,
  "scrollIntoView",
);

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
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (scrollIntoView === undefined) {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  } else {
    Object.defineProperty(Element.prototype, "scrollIntoView", scrollIntoView);
  }
});

function showRow(item: MenuItem, onSelect: () => void) {
  render(
    <Command shouldFilter={false}>
      <CommandList>
        <CommandRow item={item} onSelect={onSelect} />
      </CommandList>
    </Command>,
  );
  return screen.getByRole("option", { name: /Rate card export/u });
}

it("greys out a faded row and keeps it chosen on a click", () => {
  const onSelect = vi.fn<() => void>();
  const row = showRow(ARCHIVED_ROW, onSelect);

  expect(row).toHaveAttribute("data-faded", "true");
  expect(row).toHaveClass("text-muted-foreground");
  expect(row).toHaveAttribute("aria-disabled", "false");
  expect(row).toHaveTextContent("Archived");

  fireEvent.click(row);

  expect(onSelect).toHaveBeenCalledOnce();
});

it("leaves a row that is not faded in the colour of the text", () => {
  const row = showRow({ ...ARCHIVED_ROW, faded: false }, () => undefined);

  expect(row).not.toHaveAttribute("data-faded");
  expect(row).not.toHaveClass("text-muted-foreground");
});
