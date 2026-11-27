import type {
  AnySchema,
  ContractProcedure,
  ErrorMap,
  Meta,
} from "@orpc/contract";
import type { Access, AccessMeta } from "@repo/server-contract/access";
import { SERVER_ERROR_CODES } from "@repo/server-contract/errors";

type DeclaredProcedure = ContractProcedure<
  AnySchema,
  AnySchema,
  ErrorMap,
  Meta
>;

export interface DeclaredError {
  status: number;
  message: string | null;
}

function isAccessMeta(meta: unknown): meta is Partial<AccessMeta> {
  return typeof meta === "object" && meta !== null;
}

export class ProcedureDeclaration {
  public readonly access: Access | null;

  public readonly answersWhileMigrating: boolean;

  readonly #errorMap: ErrorMap;

  public constructor(procedure: DeclaredProcedure) {
    const { meta, errorMap } = procedure["~orpc"];
    const declared: unknown = meta;
    this.access = isAccessMeta(declared) ? (declared.access ?? null) : null;
    this.#errorMap = errorMap;
    this.answersWhileMigrating =
      this.declaredError(SERVER_ERROR_CODES.SERVER_MIGRATING) === null;
  }

  public declaredError(code: string): DeclaredError | null {
    const declared = Object.hasOwn(this.#errorMap, code)
      ? this.#errorMap[code]
      : undefined;
    if (declared === undefined) {
      return null;
    }
    return {
      status: declared.status ?? 500,
      message: declared.message ?? null,
    };
  }
}
