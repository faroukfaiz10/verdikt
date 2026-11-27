import type { Terminal } from "@xterm/xterm";

type CellSize = { width: number; height: number };

export function cellSizeOf(term: Terminal): CellSize {
  const screen = term.element?.querySelector<HTMLElement>(".xterm-screen");
  return {
    width: (screen?.offsetWidth ?? 0) / term.cols,
    height: (screen?.offsetHeight ?? 0) / term.rows,
  };
}
