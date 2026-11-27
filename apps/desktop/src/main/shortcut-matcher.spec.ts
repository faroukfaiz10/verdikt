import { bindingsOn, SHORTCUTS } from "@repo/sdk/electron-bridge";
import { describe, expect, it } from "vitest";

import { type KeyInput, matchShortcut } from "./shortcut-matcher.js";

type Chord = Partial<Omit<KeyInput, "key" | "code">> & {
  key: string;
  code: string;
};

function press(chord: Chord): KeyInput {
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

function matched(chord: Chord): string | null {
  return matchShortcut(press(chord), "darwin")?.shortcut.id ?? null;
}

describe("matchShortcut", () => {
  it("finds every shortcut of the registry by the chord it declares", () => {
    for (const shortcut of SHORTCUTS) {
      bindingsOn(shortcut, "darwin").forEach((binding, index) => {
        const found = matchShortcut(
          press({
            key: binding.key,
            code: binding.code,
            meta: binding.meta,
            alt: binding.alt,
            shift: binding.shift,
            control: binding.ctrl,
          }),
          "darwin",
        );

        expect(found).toEqual({ shortcut, index });
      });
    }
  });

  it("does not match a chord with a modifier too many or too few", () => {
    expect(matched({ key: "b", code: "KeyB", meta: true })).toBe(
      "toggle-sidebar",
    );
    expect(
      matched({ key: "b", code: "KeyB", meta: true, control: true }),
    ).toBeNull();
    expect(
      matched({ key: "B", code: "KeyB", meta: true, shift: true }),
    ).toBeNull();
    expect(matched({ key: "b", code: "KeyB" })).toBeNull();
  });

  it("matches a letter by the character typed, whatever its case", () => {
    expect(matched({ key: "O", code: "KeyO", meta: true, shift: true })).toBe(
      "open-in-finder",
    );
    expect(matched({ key: "w", code: "KeyZ", meta: true })).toBe("close-tab");
    expect(matched({ key: "z", code: "KeyW", meta: true })).toBeNull();
  });

  it("falls back on the physical key when the character typed is not ASCII", () => {
    expect(matched({ key: "и", code: "KeyB", meta: true })).toBe(
      "toggle-sidebar",
    );
    expect(matched({ key: "б", code: "Comma", meta: true })).toBe("settings");
  });

  it("matches digits, brackets and chords with Option by the physical key", () => {
    expect(
      matchShortcut(press({ key: "&", code: "Digit1", meta: true }), "darwin"),
    ).toMatchObject({
      shortcut: { id: "go-to-task" },
      index: 0,
    });
    expect(
      matchShortcut(press({ key: "ç", code: "Digit9", meta: true }), "darwin"),
    ).toMatchObject({
      shortcut: { id: "go-to-task" },
      index: 8,
    });
    expect(matched({ key: "^", code: "BracketLeft", meta: true })).toBe("back");
    expect(matched({ key: "∫", code: "KeyB", meta: true, alt: true })).toBe(
      "toggle-right-panel",
    );
  });

  it("leaves a chord its binding yields to, such as ⌘ + on the key of ⌘ ]", () => {
    expect(matched({ key: "]", code: "BracketRight", meta: true })).toBe(
      "forward",
    );
    expect(matched({ key: "$", code: "BracketRight", meta: true })).toBe(
      "forward",
    );
    expect(matched({ key: "+", code: "BracketRight", meta: true })).toBeNull();
  });

  it("matches nothing on a platform the registry has no bindings for", () => {
    expect(
      matchShortcut(press({ key: "b", code: "KeyB", meta: true }), "linux"),
    ).toBeNull();
  });
});
