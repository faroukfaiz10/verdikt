import { afterEach, describe, expect, it, vi } from "vitest";

import {
  keepsFocusOutside,
  reportFocusWithin,
} from "~/features/terminal/lib/focus-within";

function setUp() {
  const container = document.createElement("div");
  const first = document.createElement("textarea");
  const second = document.createElement("textarea");
  const outside = document.createElement("textarea");
  container.append(first, second);
  document.body.append(container, outside);
  const report = vi.fn<(focused: boolean) => void>();
  const stop = reportFocusWithin(container, report);
  return { first, second, outside, report, stop };
}

afterEach(() => {
  document.body.replaceChildren();
});

it("reports the focus entering and leaving the container", () => {
  const { first, outside, report } = setUp();

  first.focus();
  outside.focus();

  expect(report.mock.calls).toEqual([[true], [false]]);
});

it("does not report a loss while the focus moves inside the container", () => {
  const { first, second, report } = setUp();

  first.focus();
  second.focus();

  expect(report).not.toHaveBeenCalledWith(false);
});

it("reports a loss when the window loses the focus", () => {
  const { first, report } = setUp();

  first.focus();
  first.blur();

  expect(report).toHaveBeenLastCalledWith(false);
});

it("reports a loss when it stops while it holds the focus, then nothing more", () => {
  const { first, second, report, stop } = setUp();
  first.focus();

  stop();
  second.focus();

  expect(report.mock.calls).toEqual([[true], [false]]);
});

it("reports nothing when it stops without the focus, so another container keeps it", () => {
  const { first, outside, report, stop } = setUp();
  first.focus();
  outside.focus();
  report.mockClear();

  stop();

  expect(report).not.toHaveBeenCalled();
});

function placeOutside(field: HTMLElement, into?: HTMLElement): HTMLElement {
  const container = document.createElement("div");
  document.body.append(container, into ?? field);
  if (into !== undefined) into.append(field);
  return container;
}

describe("keepsFocusOutside", () => {
  it.each([
    ["an input", () => document.createElement("input")],
    ["a textarea", () => document.createElement("textarea")],
  ])("tells the user types in %s outside the container", (_case, make) => {
    const field = make();
    const container = placeOutside(field);

    field.focus();

    expect(keepsFocusOutside(container)).toBe(true);
  });

  it("tells nothing is typed outside when the focus is inside the container, on a button or nowhere", () => {
    const container = document.createElement("div");
    const inside = document.createElement("textarea");
    const button = document.createElement("button");
    container.append(inside);
    document.body.append(container, button);

    expect(keepsFocusOutside(container)).toBe(false);
    inside.focus();
    expect(keepsFocusOutside(container)).toBe(false);
    button.focus();
    expect(keepsFocusOutside(container)).toBe(false);
  });

  it("tells the user is in a menu opened outside the container", () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const entry = document.createElement("div");
    entry.setAttribute("role", "menuitem");
    entry.tabIndex = -1;
    menu.append(entry);
    const container = document.createElement("div");
    document.body.append(container, menu);

    entry.focus();

    expect(keepsFocusOutside(container)).toBe(true);
  });

  it("does not count the field of another terminal", () => {
    const other = document.createElement("div");
    other.className = "xterm";
    const field = document.createElement("textarea");
    const container = placeOutside(field, other);

    field.focus();

    expect(keepsFocusOutside(container)).toBe(false);
  });
});
