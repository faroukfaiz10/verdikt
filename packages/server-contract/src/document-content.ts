const NUL = 0;

const HEX = 16;

export function isDocumentText(bytes: Uint8Array): boolean {
  if (bytes.includes(NUL)) {
    return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export async function documentContentHash(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(HEX).padStart(2, "0"),
  ).join("");
}
