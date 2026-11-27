import { afterEach, vi } from "vitest";

import { takeViolations } from "./guards.mts";
import { prepareTestEnv } from "./setup.mts";
import { LONGER_THAN_ANY_TEST_TIMEOUT_MS } from "./wait-limit.mts";

prepareTestEnv();

const waitForState = vi.waitFor;
vi.waitFor = (callback, options) =>
  waitForState(
    callback,
    typeof options === "number"
      ? options
      : { timeout: LONGER_THAN_ANY_TEST_TIMEOUT_MS, ...options },
  );

afterEach(() => {
  const violations = takeViolations();
  if (violations.length > 0) throw new Error(violations.join("\n"));
});
