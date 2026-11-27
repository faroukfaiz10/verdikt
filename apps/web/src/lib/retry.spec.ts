import { ORPCError } from "@orpc/client";
import {
  HostConnectionLostError,
  HostUnavailableError,
} from "@repo/sdk/electron-client";
import { expect, it } from "vitest";

import { retryUnlessExceptionCode } from "~/lib/retry";

it("does not retry an error the host named", () => {
  const error = new ORPCError("GENERIC.ARGUMENT_INVALID");

  expect(retryUnlessExceptionCode(0, error)).toBe(false);
});

it("does not retry a call the host could not take because it is lost", () => {
  expect(retryUnlessExceptionCode(0, new HostUnavailableError())).toBe(false);
});

it("retries any other error three times, as the query default does", () => {
  const error = new ORPCError("INTERNAL_SERVER_ERROR");

  expect(retryUnlessExceptionCode(2, error)).toBe(true);
  expect(retryUnlessExceptionCode(3, error)).toBe(false);
});

it("retries a query the host died while answering, since a read can run twice", () => {
  expect(retryUnlessExceptionCode(0, new HostConnectionLostError())).toBe(true);
});
