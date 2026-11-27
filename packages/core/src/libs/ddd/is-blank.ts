export function isBlank(value: unknown): boolean {
  if (value === null || value === undefined || value === "") {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isBlank);
  }
  if (typeof value !== "object" || value instanceof Date) {
    return false;
  }
  return Object.keys(value).length === 0;
}
