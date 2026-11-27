import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useConfirm } from "~/hooks/use-confirm";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

function press(init: KeyboardEventInit, handled = false): void {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  if (handled) {
    event.preventDefault();
  }
  act(() => {
    window.dispatchEvent(event);
  });
}

it("confirms on the chord the registry gives Confirm, ⌘↵", () => {
  const onConfirm = vi.fn();
  renderHook(() => {
    useConfirm(onConfirm, true);
  });

  press({ key: "Enter", code: "Enter", metaKey: true });

  expect(onConfirm).toHaveBeenCalledOnce();
});

it("lets a layer above the screen keep ⌘↵: a handler on the focused control that handles the key first wins", () => {
  const onConfirm = vi.fn();
  renderHook(() => {
    useConfirm(onConfirm, true);
  });
  const control = document.createElement("button");
  document.body.append(control);
  control.addEventListener("keydown", (event) => {
    event.preventDefault();
  });

  act(() => {
    control.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  control.remove();

  expect(onConfirm).not.toHaveBeenCalled();
});

it("leaves Enter alone, a ⌘↵ already handled and a ⌘↵ while composing", () => {
  const onConfirm = vi.fn();
  renderHook(() => {
    useConfirm(onConfirm, true);
  });

  press({ key: "Enter", code: "Enter" });
  press({ key: "Enter", code: "Enter", metaKey: true }, true);
  press({ key: "Enter", code: "Enter", metaKey: true, isComposing: true });

  expect(onConfirm).not.toHaveBeenCalled();
});

it("does nothing while there is nothing to confirm", () => {
  const onConfirm = vi.fn();
  renderHook(() => {
    useConfirm(onConfirm, false);
  });

  press({ key: "Enter", code: "Enter", metaKey: true });

  expect(onConfirm).not.toHaveBeenCalled();
});

it("stops listening once unmounted", () => {
  const onConfirm = vi.fn();
  const { unmount } = renderHook(() => {
    useConfirm(onConfirm, true);
  });

  unmount();
  press({ key: "Enter", code: "Enter", metaKey: true });

  expect(onConfirm).not.toHaveBeenCalled();
});
