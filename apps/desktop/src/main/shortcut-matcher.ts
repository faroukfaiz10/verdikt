import {
  bindingsOn,
  pressMatchesBinding,
  type Shortcut,
  type ShortcutBinding,
  type ShortcutId,
  SHORTCUTS,
} from "@repo/sdk/electron-bridge";

export type KeyInput = {
  type: string;
  key: string;
  code: string;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  control: boolean;
  isAutoRepeat: boolean;
  isComposing: boolean;
};

type RegisteredShortcut = Shortcut & { id: ShortcutId };

export type ShortcutMatch = { shortcut: RegisteredShortcut; index: number };

export function matchesBinding(
  input: KeyInput,
  binding: ShortcutBinding,
): boolean {
  return pressMatchesBinding(
    {
      key: input.key,
      code: input.code,
      meta: input.meta,
      alt: input.alt,
      shift: input.shift,
      ctrl: input.control,
    },
    binding,
  );
}

export function matchShortcut(
  input: KeyInput,
  platform: NodeJS.Platform,
): ShortcutMatch | null {
  for (const shortcut of SHORTCUTS) {
    const index = bindingsOn(shortcut, platform).findIndex((binding) =>
      matchesBinding(input, binding),
    );
    if (index !== -1) {
      return { shortcut, index };
    }
  }
  return null;
}
