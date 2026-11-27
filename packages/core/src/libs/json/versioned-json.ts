import {
  VersionedJsonException,
  VersionedJsonFromNewerVersionException,
} from "@repo/core/libs/exceptions/exception";
import { z } from "zod";

type VersionReader<Value> = (stored: unknown) => Value;

const ENVELOPE = z.object({
  v: z.number().int().positive(),
  value: z.unknown(),
});

export class VersionedJson<Value> {
  public constructor(
    private readonly readers: readonly VersionReader<Value>[],
  ) {}

  public stringify(value: Value): string {
    const v = this.readers.length;
    const read = this.parse(JSON.stringify({ v, value }));
    return JSON.stringify({ v, value: read });
  }

  public parse(text: string): Value {
    const { v, value } = this.readEnvelope(text);
    const reader = this.readers[v - 1] ?? null;
    if (reader === null) {
      throw new VersionedJsonFromNewerVersionException(
        `Stored JSON has version ${v}, the code knows up to ${this.readers.length}`,
        { metadata: { version: v } },
      );
    }
    try {
      return reader(value);
    } catch (error) {
      throw new VersionedJsonException(
        `Stored JSON does not match version ${v}`,
        {
          cause: error instanceof Error ? error : new Error(String(error)),
          metadata: { version: v },
        },
      );
    }
  }

  public nextVersion<Next>(
    schema: z.ZodType<Next>,
    upgrade: (previous: Value) => Next,
  ): VersionedJson<Next> {
    return new VersionedJson([
      ...this.readers.map(
        (read) => (stored: unknown) => schema.parse(upgrade(read(stored))),
      ),
      (stored: unknown) => schema.parse(stored),
    ]);
  }

  private readEnvelope(text: string): z.infer<typeof ENVELOPE> {
    try {
      return ENVELOPE.parse(JSON.parse(text));
    } catch (error) {
      throw new VersionedJsonException("Stored JSON has no readable version", {
        cause: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}

export function versionedJson<Value>(
  schema: z.ZodType<Value>,
): VersionedJson<Value> {
  return new VersionedJson([(stored) => schema.parse(stored)]);
}
