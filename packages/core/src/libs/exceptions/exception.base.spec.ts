import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { describe, expect, it } from "vitest";

class ShelfFullException extends ExceptionBase {
  public readonly code = "SHELF.FULL";
}

class PublicShelfException extends ExceptionBase {
  public readonly code = "SHELF.PUBLIC";

  public override readonly isMetadataPublic = true;
}

describe("ExceptionBase", () => {
  it("carries message, code, cause and metadata", () => {
    const cause = new Error("disk quota");
    const exception = new ShelfFullException("no room on shelf", {
      cause,
      metadata: { shelf: "b2" },
    });

    expect(exception.message).toBe("no room on shelf");
    expect(exception.code).toBe("SHELF.FULL");
    expect(exception.cause).toBe(cause);
    expect(exception.metadata).toEqual({ shelf: "b2" });
    expect(exception.name).toBe("Error");
    expect(exception).toBeInstanceOf(Error);
  });

  it("keeps metadata private unless a subclass opts in", () => {
    expect(new ShelfFullException("x").isMetadataPublic).toBe(false);
    expect(new PublicShelfException("x").isMetadataPublic).toBe(true);
  });

  it("serializes code, message, stack, metadata and the cause as text", () => {
    const exception = new ShelfFullException("no room on shelf", {
      cause: new Error("disk quota"),
      metadata: { shelf: "b2" },
    });

    expect(exception.toJSON()).toEqual({
      code: "SHELF.FULL",
      message: "no room on shelf",
      stack: exception.stack,
      cause: "{}",
      metadata: { shelf: "b2" },
    });
  });

  it("serializes a nested exception cause through its own shape", () => {
    const inner = new ShelfFullException("inner");
    const outer = new ShelfFullException("outer", { cause: inner });

    expect(JSON.parse(outer.toJSON().cause ?? "")).toMatchObject({
      code: "SHELF.FULL",
      message: "inner",
    });
  });

  it("writes a missing cause and metadata as null in JSON", () => {
    const parsed: unknown = JSON.parse(
      JSON.stringify(new ShelfFullException("lonely")),
    );

    expect(parsed).toMatchObject({
      code: "SHELF.FULL",
      message: "lonely",
      cause: null,
      metadata: null,
    });
  });
});
