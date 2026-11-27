import type { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { commonErrors } from "@repo/server-contract/errors";
import { describe, expect, it } from "vitest";

import { Access } from "~/access/access.decorator";
import { AccessGuard } from "~/access/access.guard";
import { AccessPolicy } from "~/access/access.policy";

class NotesController {
  @Access("public")
  public open(): string {
    return "open";
  }

  @Access("member")
  public mine(): string {
    return "mine";
  }

  public undeclared(): string {
    return "undeclared";
  }
}

function contextFor(name: keyof NotesController): ExecutionContext {
  return {
    getHandler: () => Reflect.get(NotesController.prototype, name),
    getClass: () => NotesController,
  } as unknown as ExecutionContext;
}

const guard = new AccessGuard(new Reflector(), new AccessPolicy());

describe("AccessGuard", () => {
  it("lets a public route through", () => {
    expect(guard.canActivate(contextFor("open"))).toBe(true);
  });

  it.each(["mine", "undeclared"] as const)(
    "answers %s to a caller who is not signed in with 401 AUTH.UNAUTHORIZED and the contract's message",
    (name) => {
      expect(() => guard.canActivate(contextFor(name))).toThrow(
        expect.objectContaining({
          code: "AUTH.UNAUTHORIZED",
          message: commonErrors["AUTH.UNAUTHORIZED"].message,
          status: 401,
        }),
      );
    },
  );
});
