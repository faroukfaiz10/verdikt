const STORAGE_KEY = "verdikt:terminal-ids";

export type RememberedTerminal = { terminalId: string; place: string };

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function rememberedOf(item: unknown): RememberedTerminal | undefined {
  if (!isObject(item)) {
    return undefined;
  }
  const terminalId: unknown = Reflect.get(item, "terminalId");
  const place: unknown = Reflect.get(item, "place");
  return typeof terminalId === "string" && typeof place === "string"
    ? { terminalId, place }
    : undefined;
}

function rememberedListOf(value: unknown): RememberedTerminal[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const items: unknown[] = value;
  const remembered = items.map(rememberedOf);
  return remembered.every((item) => item !== undefined) ? remembered : [];
}

export function readTerminals(): RememberedTerminal[] {
  try {
    return rememberedListOf(
      JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]"),
    );
  } catch {
    return [];
  }
}

function writeTerminals(terminals: readonly RememberedTerminal[]): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(terminals));
  } catch {
    return;
  }
}

export function rememberTerminal(terminalId: string, place: string): void {
  const terminals = readTerminals();
  if (!terminals.some((terminal) => terminal.terminalId === terminalId)) {
    writeTerminals([...terminals, { terminalId, place }]);
  }
}

export function forgetTerminal(terminalId: string): void {
  writeTerminals(
    readTerminals().filter((terminal) => terminal.terminalId !== terminalId),
  );
}
