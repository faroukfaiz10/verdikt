const UUID_BYTES = 16;
const TIMESTAMP_BYTES = 6;
const BYTE = 256;
const VERSION_BYTE = 6;
const VARIANT_BYTE = 8;
const UUID_GROUPS = [8, 4, 4, 4, 12];

export function createUuidV7(now: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(UUID_BYTES));
  let time = now;
  for (let index = TIMESTAMP_BYTES - 1; index >= 0; index -= 1) {
    bytes[index] = time % BYTE;
    time = Math.floor(time / BYTE);
  }
  bytes[VERSION_BYTE] = ((bytes[VERSION_BYTE] ?? 0) % 16) + 0x70;
  bytes[VARIANT_BYTE] = ((bytes[VARIANT_BYTE] ?? 0) % 64) + 0x80;
  const hex = [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const groups: string[] = [];
  let start = 0;
  for (const length of UUID_GROUPS) {
    groups.push(hex.slice(start, start + length));
    start += length;
  }
  return groups.join("-");
}
