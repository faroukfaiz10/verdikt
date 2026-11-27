import { describe, expect, it } from "vitest";

import { hidePrivateKeys, hostLogLine, splitLines } from "./host-output.js";

const time = new Date("2026-11-03T10:00:00.000Z");

function pipeline(chunks: readonly Buffer[]): string[] {
  const written: string[] = [];
  const splitter = splitLines(
    hidePrivateKeys((line) => {
      written.push(hostLogLine(line, { stream: "stdout", run: "r1", time }));
    }),
  );
  for (const chunk of chunks) {
    splitter.push(chunk);
  }
  splitter.end();
  return written;
}

function chunksOf(text: string, size = 64 * 1024): Buffer[] {
  const bytes = Buffer.from(text);
  const chunks: Buffer[] = [];
  for (let start = 0; start < bytes.length; start += size) {
    chunks.push(bytes.subarray(start, start + size));
  }
  return chunks;
}

describe("the host output pipeline on a hostile line", () => {
  it.each([
    ["base64url", "aZ0-_"],
    ["repeated JSON keys", '"token":"a'],
    ["repeated strings in JSON", '"a",'],
  ])("handles 120 KB of %s without freezing", (_form, unit) => {
    const line = unit.repeat(Math.ceil((120 * 1024) / unit.length));

    const start = performance.now();
    pipeline(chunksOf(`${line}\n`));

    expect(performance.now() - start).toBeLessThan(500);
  });

  it("handles a JSON object made of tiny strings without freezing", () => {
    const entries = Array.from(
      { length: 6000 },
      (_, index) => `"${index}":"a"`,
    );
    const line = `{${entries.join(",")}}`;

    const start = performance.now();
    pipeline(chunksOf(`${line}\n`));

    expect(performance.now() - start).toBeLessThan(500);
  });
});
