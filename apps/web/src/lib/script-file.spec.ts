import { expect, it } from "vitest";

import { scriptFileName } from "~/lib/script-file";

it("names a script's file by the last part of the path the host gives", () => {
  expect(scriptFileName({ file: ".verdikt/teardown.sh" })).toBe("teardown.sh");
});
