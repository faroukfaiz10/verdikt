import { expect, it } from "vitest";

import { formatCount } from "~/lib/number-format";

it.each([
  [0, "0"],
  [5, "5"],
  [1200, "1,200"],
])("formats the count %i as %s", (count, expected) => {
  expect(formatCount(count)).toBe(expected);
});
