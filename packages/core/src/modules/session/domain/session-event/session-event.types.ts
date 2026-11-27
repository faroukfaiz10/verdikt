export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export const PROCESS_EXIT_EVENT = "ProcessExit";

export const PROCESS_EXIT_N = 0;
