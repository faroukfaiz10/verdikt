import {
  VersionedJsonException,
  VersionedJsonFromNewerVersionException,
} from "@repo/core/libs/exceptions/exception";
import { versionedJson } from "@repo/core/libs/json/versioned-json";
import { describe, expect, it } from "vitest";
import { z } from "zod";

const flat = versionedJson(z.object({ theme: z.string() }));
const nested = flat.nextVersion(
  z.object({ appearance: z.object({ theme: z.string() }) }),
  ({ theme }) => ({ appearance: { theme } }),
);
const labelled = nested.nextVersion(
  z.object({ appearance: z.object({ theme: z.string() }), label: z.string() }),
  ({ appearance }) => ({ appearance, label: appearance.theme.toUpperCase() }),
);

describe("versionedJson", () => {
  it("reads back what it wrote", () => {
    expect(flat.parse(flat.stringify({ theme: "dark" }))).toEqual({
      theme: "dark",
    });
  });

  it("writes its version in the stored value", () => {
    expect(flat.stringify({ theme: "dark" })).toBe(
      '{"v":1,"value":{"theme":"dark"}}',
    );
  });

  it("writes the latest version once a new shape is added", () => {
    expect(nested.stringify({ appearance: { theme: "dark" } })).toBe(
      '{"v":2,"value":{"appearance":{"theme":"dark"}}}',
    );
  });

  it("upgrades a value written by an older version", () => {
    expect(nested.parse('{"v":1,"value":{"theme":"dark"}}')).toEqual({
      appearance: { theme: "dark" },
    });
  });

  it("upgrades through every version in between", () => {
    expect(labelled.parse('{"v":1,"value":{"theme":"dark"}}')).toEqual({
      appearance: { theme: "dark" },
      label: "DARK",
    });
  });

  it("tells a value from a newer version apart, without guessing", () => {
    const text = '{"v":2,"value":{"theme":"dark"}}';

    expect(() => flat.parse(text)).toThrow(
      VersionedJsonFromNewerVersionException,
    );
    expect(() => flat.parse(text)).toThrow("version 2, the code knows up to 1");
  });

  it.each([
    ["broken JSON", "{not json"],
    ["a value with no version", '{"theme":"dark"}'],
    ["version 0", '{"v":0,"value":{"theme":"dark"}}'],
    ["a version that is not a number", '{"v":"1","value":{"theme":"dark"}}'],
    ["a JSON null", "null"],
  ])("refuses %s", (_title, text) => {
    expect(() => flat.parse(text)).toThrow(VersionedJsonException);
  });

  it("refuses a stored value its schema rejects, and keeps why", () => {
    const text = '{"v":1,"value":{"theme":3}}';

    expect(() => flat.parse(text)).toThrow(VersionedJsonException);
    expect(() => flat.parse(text)).toThrow(
      expect.objectContaining({
        code: "GENERIC.VERSIONED_JSON_INVALID",
        metadata: { version: 1 },
        cause: expect.any(z.ZodError),
      }),
    );
  });

  it("refuses to write a value its schema rejects", () => {
    const untyped: unknown = { theme: 3 };
    const schema = z.unknown().pipe(z.object({ theme: z.string() }));

    expect(() => versionedJson<unknown>(schema).stringify(untyped)).toThrow(
      VersionedJsonException,
    );
  });

  it("refuses to write a value it could not read back", () => {
    const dated = versionedJson(z.object({ at: z.date() }));

    expect(() => dated.stringify({ at: new Date(0) })).toThrow(
      VersionedJsonException,
    );
  });

  it("stores only what its schema knows", () => {
    const extra = { theme: "dark", leftover: true };

    expect(flat.stringify(extra)).toBe('{"v":1,"value":{"theme":"dark"}}');
  });

  it("refuses an upgrade that produces a value the new schema rejects", () => {
    const wrong = flat.nextVersion(
      z.object({ theme: z.string().length(1) }),
      ({ theme }) => ({ theme }),
    );

    expect(() => wrong.parse('{"v":1,"value":{"theme":"dark"}}')).toThrow(
      VersionedJsonException,
    );
  });
});
