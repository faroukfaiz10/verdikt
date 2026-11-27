import { ORPCError } from "@orpc/server";
import {
  RETRY_AFTER_SECONDS,
  type RetryLater as RetryLaterData,
  SERVER_ERROR_CODES,
  commonErrors,
} from "@repo/server-contract/errors";

type RetryLaterCode =
  | typeof SERVER_ERROR_CODES.SERVER_MIGRATING
  | typeof SERVER_ERROR_CODES.SERVER_RATE_LIMITED;

export type RetryLaterError = ORPCError<RetryLaterCode, RetryLaterData>;

export class RetryLater {
  public static migrating(): RetryLaterError {
    return RetryLater.refusal(
      SERVER_ERROR_CODES.SERVER_MIGRATING,
      RETRY_AFTER_SECONDS,
    );
  }

  public static rateLimited(retryAfterSeconds: number): RetryLaterError {
    return RetryLater.refusal(
      SERVER_ERROR_CODES.SERVER_RATE_LIMITED,
      retryAfterSeconds,
    );
  }

  public static headerOf(error: RetryLaterError): string {
    return String(error.data.retryAfterSeconds);
  }

  private static refusal(
    code: RetryLaterCode,
    retryAfterSeconds: number,
  ): RetryLaterError {
    const { status, message } = commonErrors[code];
    return new ORPCError(code, {
      defined: true,
      status,
      message,
      data: { retryAfterSeconds },
    });
  }
}
