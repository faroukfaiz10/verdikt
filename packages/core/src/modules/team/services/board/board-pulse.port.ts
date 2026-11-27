export const BOARD_PULSE = Symbol("BOARD_PULSE");

export interface BoardPulsePort {
  pulse(): readonly string[];
}
