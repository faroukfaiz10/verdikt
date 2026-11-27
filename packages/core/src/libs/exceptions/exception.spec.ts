import {
  ArgumentInvalidException,
  ArgumentNotProvidedException,
  ArgumentOutOfRangeException,
  DatabaseDiskFullException,
  GitMissingException,
  GitTooOldException,
  VersionedJsonException,
  VersionedJsonFromNewerVersionException,
} from "@repo/core/libs/exceptions/exception";
import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { describe, expect, it } from "vitest";

describe.each([
  [ArgumentInvalidException, "GENERIC.ARGUMENT_INVALID"],
  [ArgumentNotProvidedException, "GENERIC.ARGUMENT_NOT_PROVIDED"],
  [ArgumentOutOfRangeException, "GENERIC.ARGUMENT_OUT_OF_RANGE"],
  [VersionedJsonException, "GENERIC.VERSIONED_JSON_INVALID"],
  [
    VersionedJsonFromNewerVersionException,
    "GENERIC.VERSIONED_JSON_FROM_NEWER_VERSION",
  ],
  [GitMissingException, "GIT.MISSING"],
  [GitTooOldException, "GIT.TOO_OLD"],
  [DatabaseDiskFullException, "DATABASE.DISK_FULL"],
])("%o", (Exception, code) => {
  it("is an ExceptionBase and an Error with its own code", () => {
    const exception = new Exception("bad width");

    expect(exception).toBeInstanceOf(ExceptionBase);
    expect(exception).toBeInstanceOf(Error);
    expect(exception.code).toBe(code);
    expect(exception.message).toBe("bad width");
  });

  it("keeps the cause and metadata it was given", () => {
    const cause = new RangeError("width overflow");
    const exception = new Exception("bad width", {
      cause,
      metadata: { width: -3 },
    });

    expect(exception.cause).toBe(cause);
    expect(exception.metadata).toEqual({ width: -3 });
  });
});
