import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { expect, it, vi } from "vitest";

import { Button } from "~/components/ui/button";
import { useReorder } from "~/features/settings/hooks/use-reorder";

const ROW_HEIGHT = 44;

type Row = { id: string };

const START: Row[] = ["zed", "finder", "terminal"].map((id) => ({ id }));

function Harness({ onReorder }: { onReorder: (items: Row[]) => void }) {
  const [items, setItems] = useState(START);
  return (
    <Rows
      items={items}
      onReorder={(next) => {
        onReorder(next);
        setItems(next);
      }}
    />
  );
}

function Rows({
  items,
  onReorder,
}: {
  items: Row[];
  onReorder: (items: Row[]) => void;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const reorder = useReorder({ items, listRef, onReorder });
  return (
    <ul ref={listRef} aria-label="Rows">
      {reorder.items.map((item, index) => (
        <li
          key={item.id}
          data-reorder-row=""
          data-dragging={reorder.draggingId === item.id}
          ref={(row) => {
            if (row !== null) {
              row.getBoundingClientRect = () =>
                DOMRect.fromRect({
                  y: index * ROW_HEIGHT,
                  height: ROW_HEIGHT,
                  width: 100,
                });
            }
          }}
        >
          <Button
            aria-label={`Move ${item.id}`}
            {...reorder.handleProps(item.id)}
          >
            {item.id}
          </Button>
        </li>
      ))}
    </ul>
  );
}

function SlowHarness({ onReorder }: { onReorder: (items: Row[]) => void }) {
  const listRef = useRef<HTMLUListElement>(null);
  const reorder = useReorder({ items: START, listRef, onReorder });
  return (
    <ul ref={listRef} aria-label="Rows">
      {reorder.items.map((item) => (
        <li key={item.id} data-reorder-row="">
          <Button
            aria-label={`Move ${item.id}`}
            {...reorder.handleProps(item.id)}
          >
            {item.id}
          </Button>
        </li>
      ))}
    </ul>
  );
}

function order(): string[] {
  return screen.getAllByRole("listitem").map((row) => row.textContent);
}

function pointer(type: string, clientY: number): void {
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientY }));
  });
}

function setup() {
  const onReorder = vi.fn<(items: Row[]) => void>();
  render(<Harness onReorder={onReorder} />);
  return onReorder;
}

function ids(items: Row[] | undefined): string[] {
  return (items ?? []).map((item) => item.id);
}

it("reorders the rows live under the pointer, and asks for one move on release", () => {
  const onReorder = setup();
  fireEvent.pointerDown(screen.getByRole("button", { name: "Move terminal" }), {
    button: 0,
  });

  pointer("pointermove", ROW_HEIGHT + 10);
  expect(order()).toEqual(["zed", "terminal", "finder"]);
  pointer("pointermove", 5);
  expect(order()).toEqual(["terminal", "zed", "finder"]);
  expect(onReorder).not.toHaveBeenCalled();

  pointer("pointerup", 5);

  expect(onReorder).toHaveBeenCalledOnce();
  expect(ids(onReorder.mock.calls[0]?.[0])).toEqual([
    "terminal",
    "zed",
    "finder",
  ]);
  expect(order()).toEqual(["terminal", "zed", "finder"]);
});

it("puts the order back and asks for nothing when Escape cancels a drag", () => {
  const onReorder = setup();
  fireEvent.pointerDown(screen.getByRole("button", { name: "Move zed" }), {
    button: 0,
  });
  pointer("pointermove", 3 * ROW_HEIGHT);
  expect(order()).toEqual(["finder", "terminal", "zed"]);

  const escape = new KeyboardEvent("keydown", {
    key: "Escape",
    cancelable: true,
  });
  act(() => {
    window.dispatchEvent(escape);
  });
  pointer("pointerup", 3 * ROW_HEIGHT);

  expect(escape.defaultPrevented).toBe(true);
  expect(order()).toEqual(["zed", "finder", "terminal"]);
  expect(onReorder).not.toHaveBeenCalled();
});

it("asks for nothing when the row is dropped where it was", () => {
  const onReorder = setup();
  fireEvent.pointerDown(screen.getByRole("button", { name: "Move finder" }), {
    button: 0,
  });
  pointer("pointermove", ROW_HEIGHT + 1);
  pointer("pointerup", ROW_HEIGHT + 1);

  expect(onReorder).not.toHaveBeenCalled();
});

it("moves a row with the arrow keys, keeps the focus on it, and stops at the ends", () => {
  const onReorder = setup();
  const handle = screen.getByRole("button", { name: "Move finder" });
  handle.focus();

  fireEvent.keyDown(handle, { key: "ArrowUp" });

  expect(ids(onReorder.mock.calls[0]?.[0])).toEqual([
    "finder",
    "zed",
    "terminal",
  ]);
  expect(order()).toEqual(["finder", "zed", "terminal"]);
  expect(screen.getByRole("button", { name: "Move finder" })).toHaveFocus();

  fireEvent.keyDown(screen.getByRole("button", { name: "Move finder" }), {
    key: "ArrowUp",
  });
  expect(onReorder).toHaveBeenCalledTimes(1);
});

it("builds each arrow key move on the one before, even before the list comes back", () => {
  const onReorder = vi.fn<(items: Row[]) => void>();
  render(<SlowHarness onReorder={onReorder} />);
  const handle = screen.getByRole("button", { name: "Move terminal" });
  handle.focus();

  fireEvent.keyDown(handle, { key: "ArrowUp" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Move terminal" }), {
    key: "ArrowUp",
  });

  expect(ids(onReorder.mock.calls[1]?.[0])).toEqual([
    "terminal",
    "zed",
    "finder",
  ]);
  expect(order()).toEqual(["terminal", "zed", "finder"]);
});

it("keeps a drag alive when the list comes back from the host, and places the dragged row on the new list", () => {
  const onReorder = vi.fn<(items: Row[]) => void>();
  const view = render(<Rows items={START} onReorder={onReorder} />);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Move terminal" }), {
    button: 0,
  });
  pointer("pointermove", 5);
  expect(order()).toEqual(["terminal", "zed", "finder"]);

  view.rerender(
    <Rows
      items={[
        { id: "finder" },
        { id: "zed" },
        { id: "terminal" },
        { id: "c1" },
      ]}
      onReorder={onReorder}
    />,
  );
  expect(order()).toEqual(["terminal", "zed", "finder", "c1"]);
  expect(screen.getAllByRole("listitem")[0]).toHaveAttribute(
    "data-dragging",
    "true",
  );

  pointer("pointerup", 5);

  expect(ids(onReorder.mock.calls[0]?.[0])).toEqual([
    "terminal",
    "zed",
    "finder",
    "c1",
  ]);
});
