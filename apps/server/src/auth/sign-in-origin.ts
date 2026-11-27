import type { IncomingHttpHeaders } from "node:http";

import { ORPCError } from "@orpc/server";
import { SERVER_ERROR_CODES, signInErrors } from "@repo/server-contract/errors";

const CODE = SERVER_ERROR_CODES.AUTH_ORIGIN_REFUSED;

const CROSS_SITE = "cross-site";

export type OriginRefused = ORPCError<typeof CODE, undefined>;

export class SignInOrigin {
  readonly #publicOrigin: string;

  public constructor(publicUrl: string) {
    this.#publicOrigin = new URL(publicUrl).origin;
  }

  public refusalOf(headers: IncomingHttpHeaders): OriginRefused | null {
    if (headers["sec-fetch-site"]?.trim().toLowerCase() === CROSS_SITE) {
      return this.refusal();
    }
    const origin = headers.origin ?? null;
    if (origin === null || this.isPublic(origin)) {
      return null;
    }
    return this.refusal();
  }

  private isPublic(origin: string): boolean {
    return (
      URL.canParse(origin) && new URL(origin).origin === this.#publicOrigin
    );
  }

  private refusal(): OriginRefused {
    const { status, message } = signInErrors[CODE];
    return new ORPCError(CODE, { defined: true, status, message });
  }
}
