import { ORPCError, os } from "@orpc/server";
import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import type { AccessMeta } from "@repo/server-contract/access";

import { ProcedureDeclaration } from "~/access/procedure-declaration";

function publicDataOf(
  error: ExceptionBase,
): { defined: true; data: Record<string, unknown> } | null {
  return error.isMetadataPublic && error.metadata !== null
    ? { defined: true, data: error.metadata }
    : null;
}

export const exceptionMiddleware = os
  .$meta<AccessMeta>({ access: null })
  .middleware(async ({ next, procedure }) => {
    try {
      return await next();
    } catch (error) {
      if (!(error instanceof ExceptionBase)) {
        throw error;
      }
      const declared = new ProcedureDeclaration(procedure).declaredError(
        error.code,
      );
      if (declared === null) {
        throw error;
      }
      throw new ORPCError<string, unknown>(error.code, {
        status: declared.status,
        message: declared.message ?? error.message,
        ...publicDataOf(error),
        cause: error,
      });
    }
  });
