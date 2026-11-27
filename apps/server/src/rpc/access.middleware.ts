import { ORPCError, os } from "@orpc/server";
import type { AccessMeta } from "@repo/server-contract/access";

import { ACCESS_DENIALS } from "~/access/access.policy";
import { ProcedureDeclaration } from "~/access/procedure-declaration";
import { RetryLater } from "~/access/retry-later";
import type { Viewer } from "~/access/viewer";
import type { ServerContext } from "~/rpc/server.context";

export const accessMiddleware = os
  .$context<ServerContext>()
  .$meta<AccessMeta>({ access: null })
  .middleware(async ({ context, next, procedure }) => {
    const declaration = new ProcedureDeclaration(procedure);
    if (
      !declaration.answersWhileMigrating &&
      !context.migrations.isMigrated()
    ) {
      const refusal = RetryLater.migrating();
      context.resHeaders?.set("Retry-After", RetryLater.headerOf(refusal));
      throw refusal;
    }
    const viewer: Viewer | null =
      declaration.access === "public"
        ? null
        : await context.viewers.resolveViewer(context.headers);
    const verdict = context.access.decide(declaration.access, viewer);
    if (verdict !== "allowed") {
      const { code, status, message } = ACCESS_DENIALS[verdict];
      throw new ORPCError(code, { status, message });
    }
    return next({ context: { viewer } });
  });

export const signedInMiddleware = os
  .$context<{ viewer: Viewer | null }>()
  .middleware(({ context, next }) => {
    if (context.viewer === null) {
      throw new Error(
        "a procedure that needs a member declares an access that admits anyone",
      );
    }
    return next({ context: { viewer: context.viewer } });
  });
