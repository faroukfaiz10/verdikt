import { readFileSync } from "node:fs";

export function readJsonFile(path: string): unknown {
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  return value;
}

export function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

export function fieldOf(value: unknown, key: string): unknown {
  if (!isObject(value)) {
    throw new Error(`cannot read "${key}" of a value that is not an object`);
  }
  const field: unknown = Reflect.get(value, key);
  return field;
}

export function objectField(value: unknown, key: string): object {
  const field = fieldOf(value, key);
  if (!isObject(field)) {
    throw new Error(`"${key}" is not an object`);
  }
  return field;
}

export function stringField(value: unknown, key: string): string {
  const field = fieldOf(value, key);
  if (typeof field !== "string") {
    throw new TypeError(`"${key}" is not a string`);
  }
  return field;
}

export function numberField(value: unknown, key: string): number {
  const field = fieldOf(value, key);
  if (typeof field !== "number") {
    throw new TypeError(`"${key}" is not a number`);
  }
  return field;
}

export function booleanField(value: unknown, key: string): boolean {
  const field = fieldOf(value, key);
  if (typeof field !== "boolean") {
    throw new TypeError(`"${key}" is not a boolean`);
  }
  return field;
}

export function nullableStringField(
  value: unknown,
  key: string,
): string | null {
  const field = fieldOf(value, key);
  return field === null ? null : stringField(value, key);
}

export function nullableBooleanField(
  value: unknown,
  key: string,
): boolean | null {
  const field = fieldOf(value, key);
  return field === null ? null : booleanField(value, key);
}

export function arrayField(value: unknown, key: string): unknown[] {
  const field = fieldOf(value, key);
  if (!Array.isArray(field)) {
    throw new TypeError(`"${key}" is not an array`);
  }
  const items: unknown[] = field;
  return items;
}

export function stringsField(value: unknown, key: string): string[] {
  const items = arrayField(value, key);
  const strings = items.filter((item) => typeof item === "string");
  if (strings.length !== items.length) {
    throw new TypeError(`"${key}" is not a list of strings`);
  }
  return strings;
}

export function recordField<T>(
  value: unknown,
  key: string,
  readItem: (record: object, name: string) => T,
): Record<string, T> {
  const record = objectField(value, key);
  return Object.fromEntries(
    Object.keys(record).map((name) => [name, readItem(record, name)]),
  );
}

export function keysOfOptionalField(value: unknown, key: string): string[] {
  const field = fieldOf(value, key);
  if (field === undefined) {
    return [];
  }
  return Object.keys(objectField(value, key));
}
