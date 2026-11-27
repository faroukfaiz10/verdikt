import { exceptionCodeOf, isHostUnavailable } from "@repo/sdk/electron-client";

const MAX_RETRIES = 3;

export function retryUnlessExceptionCode(
  failureCount: number,
  error: unknown,
): boolean {
  return (
    failureCount < MAX_RETRIES &&
    exceptionCodeOf(error) === null &&
    !isHostUnavailable(error)
  );
}
