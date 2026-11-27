import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  documentContentHash,
  isDocumentText,
} from "../src/document-content.js";

const encoder = new TextEncoder();

describe("isDocumentText", () => {
  it.each([
    ["plain ASCII", encoder.encode("# Plan")],
    ["UTF-8 beyond ASCII", encoder.encode("Résumé — 計画")],
    ["nothing", new Uint8Array()],
  ])("accepts %s", (_name, bytes) => {
    expect(isDocumentText(bytes)).toBe(true);
  });

  it.each([
    ["a NUL byte", Uint8Array.of(0x23, 0x00, 0x41)],
    ["a lone continuation byte", Uint8Array.of(0x41, 0x80)],
    ["a truncated sequence", Uint8Array.of(0xe2, 0x82)],
  ])("refuses %s", (_name, bytes) => {
    expect(isDocumentText(bytes)).toBe(false);
  });
});

describe("documentContentHash", () => {
  it.each([
    ["some text", encoder.encode("# Plan\n")],
    ["nothing", new Uint8Array()],
  ])(
    "names %s by the lowercase hex sha-256 of its bytes",
    async (_n, bytes) => {
      expect(await documentContentHash(bytes)).toBe(
        createHash("sha256").update(bytes).digest("hex"),
      );
    },
  );
});
