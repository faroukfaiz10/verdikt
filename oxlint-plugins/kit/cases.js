import { describe, it } from "node:test";

import { RuleTester } from "oxlint/plugins-dev";

RuleTester.describe = (text, fn) => {
  void describe(text, fn);
};
RuleTester.it = (text, fn) => {
  void it(text, fn);
};

export function suite(rule, cases) {
  const { accepts = [], rejects = [], cwd = process.cwd() } = cases ?? {};
  const tester = new RuleTester({ cwd });
  tester.run(rule.id, rule, {
    valid: accepts.map(toTestCase),
    invalid: rejects.map((entry) => ({
      ...toTestCase(entry),
      errors: toExpectedErrors(entry.problems),
    })),
  });
}

function toTestCase({ title, file, source, options, fixed }) {
  const testCase = { name: title, filename: file, code: source };
  if (options !== undefined) testCase.options = options;
  if (fixed !== undefined) testCase.output = fixed;
  return testCase;
}

function toExpectedErrors(problems) {
  if (typeof problems === "number") return problems;
  if (!Array.isArray(problems)) {
    throw new TypeError(
      "A reject entry needs problems: a count or a list of { says, line?, column? }.",
    );
  }
  return problems.map(toExpectedError);
}

function toExpectedError({ says, line, column }) {
  if (!(says instanceof RegExp)) {
    throw new TypeError("Each expected problem needs says as a RegExp.");
  }
  const expected = { message: says };
  if (line !== undefined) expected.line = line;
  if (column !== undefined) expected.column = column - 1;
  return expected;
}
