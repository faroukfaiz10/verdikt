import { afterEach } from "vitest";

import { takeViolations } from "./guards.mts";
import { prepareTestEnv } from "./setup.mts";

prepareTestEnv();

afterEach(() => {
  const violations = takeViolations();
  if (violations.length > 0) throw new Error(violations.join("\n"));
});
