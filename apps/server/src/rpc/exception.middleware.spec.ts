import { ORPCError, call, implement } from "@orpc/server";
import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { accessProcedure } from "@repo/server-contract/access";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { exceptionMiddleware } from "~/rpc/exception.middleware";

const SHELF_FULL = "SHELF.FULL";

const SHELF_LOCKED = "SHELF.LOCKED";

class ShelfFullException extends ExceptionBase {
  public readonly code = SHELF_FULL;

  public override readonly isMetadataPublic = true;

  public constructor(free: number) {
    super("the shelf is full", { metadata: { free } });
  }
}

class ShelfLockedException extends ExceptionBase {
  public readonly code = SHELF_LOCKED;

  public constructor() {
    super("the shelf is locked", { metadata: { lockedBy: "the librarian" } });
  }
}

const contract = {
  shelve: accessProcedure
    .meta({ access: "public" })
    .route({ method: "POST", path: "/shelve" })
    .errors({
      [SHELF_FULL]: {
        status: 409,
        message: "No room left on this shelf.",
        data: z.object({ free: z.number() }),
      },
      [SHELF_LOCKED]: { status: 423, message: "This shelf is locked." },
    })
    .input(z.object({ locked: z.boolean() }))
    .output(z.object({})),
};

const os = implement(contract).use(exceptionMiddleware);

const shelve = os.shelve.handler(({ input }) => {
  throw input.locked ? new ShelfLockedException() : new ShelfFullException(2);
});

async function errorOf(locked: boolean): Promise<ORPCError<string, unknown>> {
  try {
    await call(shelve, { locked });
  } catch (error) {
    if (error instanceof ORPCError) {
      return error;
    }
    throw error;
  }
  throw new Error("the procedure did not fail");
}

describe("exceptionMiddleware", () => {
  it("carries the metadata of an exception that declares it public as the error's data", async () => {
    const error = await errorOf(false);

    expect({
      code: error.code,
      status: error.status,
      message: error.message,
      defined: error.defined,
      data: error.data,
    }).toEqual({
      code: SHELF_FULL,
      status: 409,
      message: "No room left on this shelf.",
      defined: true,
      data: { free: 2 },
    });
  });

  it("never carries the metadata of an exception that keeps it private", async () => {
    const error = await errorOf(true);

    expect({
      code: error.code,
      status: error.status,
      data: error.data,
    }).toEqual({
      code: SHELF_LOCKED,
      status: 423,
      data: undefined,
    });
  });
});
