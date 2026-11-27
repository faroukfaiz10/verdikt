import { act, renderHook } from "@testing-library/react";
import { expect, it, onTestFinished, vi } from "vitest";

import { useClose } from "~/hooks/use-close";

vi.mock("~/lib/host", () => ({ hostPlatform: "darwin" }));

function handledFirst(event: Event): void {
  event.preventDefault();
}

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

it("closes on the chord the registry gives Close, Esc, and hands over the key press", () => {
  const onClose = vi.fn();
  renderHook(() => {
    useClose(onClose);
  });

  press({ key: "Escape", code: "Escape" });

  expect(onClose).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledWith(
    expect.objectContaining({ key: "Escape" }),
  );
});

it("leaves an Esc that something above already handled", () => {
  const onClose = vi.fn();
  renderHook(() => {
    useClose(onClose);
  });

  press({ key: "Escape", code: "Escape" }, true);

  expect(onClose).not.toHaveBeenCalled();
});

it("leaves other keys, Esc with a modifier and Esc while composing", () => {
  const onClose = vi.fn();
  renderHook(() => {
    useClose(onClose);
  });

  press({ key: "Enter", code: "Enter" });
  press({ key: "Escape", code: "Escape", metaKey: true });
  press({ key: "Escape", code: "Escape", isComposing: true });

  expect(onClose).not.toHaveBeenCalled();
});

it("stops listening once unmounted", () => {
  const onClose = vi.fn();
  const { unmount } = renderHook(() => {
    useClose(onClose);
  });

  unmount();
  press({ key: "Escape", code: "Escape" });

  expect(onClose).not.toHaveBeenCalled();
});

it("lets a layer over the screen close first, and the screen under it leave the key", () => {
  const onScreenClose = vi.fn();
  const onLayerClose = vi.fn((event: KeyboardEvent) => {
    event.preventDefault();
  });
  renderHook(() => {
    useClose(onScreenClose);
    useClose(onLayerClose, { layer: true });
  });

  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  expect(onLayerClose).toHaveBeenCalledOnce();
  expect(onScreenClose).not.toHaveBeenCalled();
});

it("leaves a layer's Esc that a menu or a drag handled before it", () => {
  const onLayerClose = vi.fn();
  renderHook(() => {
    useClose(onLayerClose, { layer: true });
  });
  window.addEventListener("keydown", handledFirst, { capture: true });
  onTestFinished(() => {
    window.removeEventListener("keydown", handledFirst, { capture: true });
  });

  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  expect(onLayerClose).not.toHaveBeenCalled();
});
