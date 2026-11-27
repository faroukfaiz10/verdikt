import { EventEmitter } from "node:events";

import {
  SHORTCUT_MESSAGE,
  TERMINAL_FOCUS_MESSAGE,
} from "@repo/sdk/electron-bridge";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import { ShortcutBroker } from "./shortcut-broker.js";
import type { KeyInput } from "./shortcut-matcher.js";

const listen = vi.hoisted(() =>
  vi.fn<
    (
      channel: string,
      handler: (event: unknown, focused: unknown) => void,
    ) => void
  >(),
);

vi.mock("electron", () => ({
  ipcMain: { on: listen },
}));

const ORIGIN = "verdikt-app://app";

type FakeContents = EventEmitter & {
  mainFrame: { origin: string };
  send: Mock<(channel: string, fired: unknown) => void>;
};

type Chord = Partial<KeyInput> & { key: string; code: string };

function fakeContents(): FakeContents {
  return Object.assign(new EventEmitter(), {
    mainFrame: { origin: ORIGIN },
    send: vi.fn<(channel: string, fired: unknown) => void>(),
  });
}

function keyInput(chord: Chord): KeyInput {
  return {
    type: "keyDown",
    meta: false,
    alt: false,
    shift: false,
    control: false,
    isAutoRepeat: false,
    isComposing: false,
    ...chord,
  };
}

const TOGGLE_SIDEBAR: Chord = { key: "b", code: "KeyB", meta: true };
const TOGGLE_RIGHT_PANEL: Chord = {
  key: "∫",
  code: "KeyB",
  meta: true,
  alt: true,
};
const COMMAND_MENU: Chord = { key: "k", code: "KeyK", meta: true };
const CLOSE_TAB: Chord = { key: "w", code: "KeyW", meta: true };
const FULL_PAGE: Chord = {
  key: "Enter",
  code: "Enter",
  meta: true,
  shift: true,
};

function press(contents: FakeContents, chord: Chord): boolean {
  const event = { preventDefault: vi.fn() };
  contents.emit("before-input-event", event, keyInput(chord));
  return event.preventDefault.mock.calls.length > 0;
}

describe("ShortcutBroker", () => {
  let broker: ShortcutBroker;
  let warn: Mock<(message: string) => void>;
  let reportFocus: (
    contents: FakeContents,
    focused: unknown,
    frame?: { origin: string },
  ) => void;

  beforeEach(() => {
    listen.mockReset();
    warn = vi.fn();
    broker = new ShortcutBroker({
      logger: { warn },
      platform: "darwin",
      isTrustedOrigin: (origin) => origin === ORIGIN,
    });
    broker.listen();
    reportFocus = (contents, focused, frame = contents.mainFrame) => {
      const handler = listen.mock.calls.find(
        ([channel]) => channel === TERMINAL_FOCUS_MESSAGE,
      )?.[1];
      handler?.({ sender: contents, senderFrame: frame }, focused);
    };
  });

  function attached(): FakeContents {
    const contents = fakeContents();
    broker.attach(contents);
    return contents;
  }

  it("holds back a shortcut that acts and sends it to the page once", () => {
    const contents = attached();

    expect(press(contents, TOGGLE_SIDEBAR)).toBe(true);
    expect(press(contents, TOGGLE_RIGHT_PANEL)).toBe(true);

    expect(contents.send.mock.calls).toEqual([
      [SHORTCUT_MESSAGE, { id: "toggle-sidebar", index: 0 }],
      [SHORTCUT_MESSAGE, { id: "toggle-right-panel", index: 0 }],
    ]);
  });

  it("swallows the repeats and the release of a key it held back, without sending them", () => {
    const contents = attached();
    press(contents, TOGGLE_SIDEBAR);

    expect(press(contents, { ...TOGGLE_SIDEBAR, isAutoRepeat: true })).toBe(
      true,
    );
    expect(press(contents, { ...TOGGLE_SIDEBAR, type: "keyUp" })).toBe(true);
    expect(press(contents, { ...TOGGLE_SIDEBAR, type: "keyUp" })).toBe(false);

    expect(contents.send).toHaveBeenCalledOnce();
  });

  it("lets through the release of a plain key after a held-back release that never came", () => {
    const contents = attached();
    press(contents, TOGGLE_SIDEBAR);

    expect(press(contents, { key: "b", code: "KeyB" })).toBe(false);
    expect(press(contents, { key: "b", code: "KeyB", type: "keyUp" })).toBe(
      false,
    );
  });

  it("forgets the keys it held back when the page navigates or its renderer goes", () => {
    const contents = attached();

    for (const gone of ["did-navigate", "render-process-gone", "destroyed"]) {
      press(contents, TOGGLE_SIDEBAR);
      contents.emit(gone);
      expect(press(contents, { ...TOGGLE_SIDEBAR, type: "keyUp" })).toBe(false);
    }
  });

  it("lets through a key that is no shortcut, and its release", () => {
    const contents = attached();

    expect(press(contents, { key: "b", code: "KeyB" })).toBe(false);
    expect(press(contents, { key: "b", code: "KeyB", type: "keyUp" })).toBe(
      false,
    );
    expect(contents.send).not.toHaveBeenCalled();
  });

  it("holds ⌘W and ⇧⌘↵ outside the terminal, and sends them to the page", () => {
    const contents = attached();

    expect(press(contents, CLOSE_TAB)).toBe(true);
    expect(press(contents, FULL_PAGE)).toBe(true);
    expect(contents.send.mock.calls).toEqual([
      [SHORTCUT_MESSAGE, { id: "close-tab", index: 0 }],
      [SHORTCUT_MESSAGE, { id: "show-file-full-page", index: 0 }],
    ]);
  });

  it("leaves ⌘W and ⇧⌘↵ to Claude when the terminal has focus", () => {
    const contents = attached();
    reportFocus(contents, true);

    expect(press(contents, CLOSE_TAB)).toBe(false);
    expect(press(contents, FULL_PAGE)).toBe(false);
    expect(contents.send).not.toHaveBeenCalled();
  });

  it("acts on the command menu, in the terminal too, and sends it to the page", () => {
    const contents = attached();
    reportFocus(contents, true);

    expect(press(contents, COMMAND_MENU)).toBe(true);
    expect(contents.send).toHaveBeenCalledExactlyOnceWith(SHORTCUT_MESSAGE, {
      id: "command-menu",
      index: 0,
    });
  });

  it("acts on New task, in the terminal too, and sends it to the page", () => {
    const contents = attached();
    reportFocus(contents, true);

    expect(press(contents, { key: "n", code: "KeyN", meta: true })).toBe(true);
    expect(contents.send).toHaveBeenCalledExactlyOnceWith(SHORTCUT_MESSAGE, {
      id: "new-task",
      index: 0,
    });
  });

  it("sends Open in, ⌘ 1 to 9, Back and Forward to the page once a press", () => {
    const contents = attached();
    const chords: Chord[] = [
      { key: "o", code: "KeyO", meta: true },
      { key: "O", code: "KeyO", meta: true, shift: true },
      { key: "2", code: "Digit2", meta: true },
      { key: "[", code: "BracketLeft", meta: true },
      { key: "]", code: "BracketRight", meta: true },
    ];

    for (const chord of chords) {
      expect(press(contents, chord)).toBe(true);
      expect(press(contents, { ...chord, isAutoRepeat: true })).toBe(true);
      expect(press(contents, { ...chord, type: "keyUp" })).toBe(true);
    }

    expect(contents.send.mock.calls).toEqual([
      [SHORTCUT_MESSAGE, { id: "open-in-editor", index: 0 }],
      [SHORTCUT_MESSAGE, { id: "open-in-finder", index: 0 }],
      [SHORTCUT_MESSAGE, { id: "go-to-task", index: 1 }],
      [SHORTCUT_MESSAGE, { id: "back", index: 0 }],
      [SHORTCUT_MESSAGE, { id: "forward", index: 0 }],
    ]);
  });

  it("acts on Open in while the terminal has focus, and leaves ⌘ 1, Back and Forward to the terminal", () => {
    const contents = attached();
    reportFocus(contents, true);

    expect(press(contents, { key: "o", code: "KeyO", meta: true })).toBe(true);
    expect(press(contents, { key: "1", code: "Digit1", meta: true })).toBe(
      false,
    );
    expect(press(contents, { key: "[", code: "BracketLeft", meta: true })).toBe(
      false,
    );
    expect(
      press(contents, { key: "]", code: "BracketRight", meta: true }),
    ).toBe(false);

    expect(contents.send).toHaveBeenCalledExactlyOnceWith(SHORTCUT_MESSAGE, {
      id: "open-in-editor",
      index: 0,
    });
  });

  it("leaves Esc to the page, which acts on it itself", () => {
    const contents = attached();

    expect(press(contents, { key: "Escape", code: "Escape" })).toBe(false);
    expect(contents.send).not.toHaveBeenCalled();
  });

  it("lets through a key typed while an input method composes", () => {
    const contents = attached();

    expect(press(contents, { ...TOGGLE_SIDEBAR, isComposing: true })).toBe(
      false,
    );
    expect(contents.send).not.toHaveBeenCalled();
  });

  it("still acts on a shortcut that works in the terminal while the terminal has focus", () => {
    const contents = attached();
    reportFocus(contents, true);

    expect(press(contents, TOGGLE_SIDEBAR)).toBe(true);
    expect(contents.send).toHaveBeenCalledOnce();
  });

  describe("with a shortcut that acts but leaves the terminal alone", () => {
    const SETTINGS: Chord = { key: ",", code: "Comma", meta: true };

    it("leaves it to the terminal while the terminal has focus, and acts on it once the focus is gone", () => {
      const contents = attached();

      reportFocus(contents, true);
      expect(press(contents, SETTINGS)).toBe(false);

      reportFocus(contents, false);
      expect(press(contents, SETTINGS)).toBe(true);
      expect(contents.send).toHaveBeenCalledExactlyOnceWith(SHORTCUT_MESSAGE, {
        id: "settings",
        index: 0,
      });
    });

    it("refuses a focus report from a subframe or an untrusted origin", () => {
      const contents = attached();

      reportFocus(contents, true, { origin: ORIGIN });
      reportFocus(contents, true, { origin: "https://elsewhere.example" });

      expect(press(contents, SETTINGS)).toBe(true);
      expect(warn).toHaveBeenCalledTimes(2);
    });

    it("forgets the terminal's focus when the page navigates or its renderer goes", () => {
      const contents = attached();

      for (const gone of ["did-navigate", "render-process-gone", "destroyed"]) {
        reportFocus(contents, true);
        contents.emit(gone);
        expect(press(contents, SETTINGS)).toBe(true);
      }
    });

    it("keeps the focus of each page apart", () => {
      const focused = attached();
      const other = attached();

      reportFocus(focused, true);

      expect(press(focused, SETTINGS)).toBe(false);
      expect(press(other, SETTINGS)).toBe(true);
    });
  });
});
