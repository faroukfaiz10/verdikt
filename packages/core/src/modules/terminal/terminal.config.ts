export const TERMINAL_PROGRAMS = ["claude", "shell"] as const;

export type TerminalProgram = (typeof TERMINAL_PROGRAMS)[number];

export const PASTE_MAX_CHARS = 65_536;
