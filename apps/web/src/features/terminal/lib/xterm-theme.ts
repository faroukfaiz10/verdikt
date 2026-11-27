import type { ITheme } from "@xterm/xterm";

import {
  TERMINAL_SURFACES,
  type TerminalSurface,
} from "~/features/terminal/lib/terminal-surface";
import { type ColourReader, readColour, toHex } from "~/lib/token-colour";

type TokenSource = { getPropertyValue(name: string): string };

type XtermThemeOptions = {
  read?: ColourReader;
  surface?: TerminalSurface;
};

function themeTokens(
  surface: TerminalSurface,
): readonly (readonly [keyof ITheme, string])[] {
  const ground = TERMINAL_SURFACES[surface].token;
  return [
    ["background", ground],
    ["foreground", "--code-foreground"],
    ["cursor", "--code-foreground"],
    ["cursorAccent", ground],
    ["selectionBackground", "--ring"],
  ];
}

export function xtermTheme(
  tokens: TokenSource = getComputedStyle(document.documentElement),
  { read = readColour, surface = "code" }: XtermThemeOptions = {},
): ITheme {
  const theme: ITheme = {};
  for (const [slot, token] of themeTokens(surface)) {
    const value = tokens.getPropertyValue(token).trim();
    const rgba = value === "" ? undefined : read(value);
    if (rgba !== undefined) {
      Reflect.set(theme, slot, toHex(rgba));
    }
  }
  return theme;
}
