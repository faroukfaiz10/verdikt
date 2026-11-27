import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { commitMessageProblem } from "./commit-message.mts";

describe("commitMessageProblem", () => {
  test("accepts a typed header, with or without a scope or a bang", () => {
    assert.equal(commitMessageProblem("feat: a terminal page\n"), null);
    assert.equal(
      commitMessageProblem("fix(skills): use the origin remote\n\nBody.\n"),
      null,
    );
    assert.equal(
      commitMessageProblem("refactor(core)!: drop the generator"),
      null,
    );
  });

  test("reads the first line that is neither blank nor a git comment", () => {
    assert.equal(
      commitMessageProblem(
        "# Please enter the commit message\n\ndocs: trim AGENTS.md\n",
      ),
      null,
    );
  });

  test("lets git's own merge, revert and fixup headers through", () => {
    assert.equal(commitMessageProblem("Merge branch 'main' into x"), null);
    assert.equal(commitMessageProblem('Revert "feat: a terminal page"'), null);
    assert.equal(commitMessageProblem("fixup! feat: a terminal page"), null);
  });

  test("refuses a header without a known type, and says how to write it", () => {
    const problem = commitMessageProblem("Update stuff");
    assert.match(problem ?? "", /not a Conventional Commit/);
    assert.match(commitMessageProblem("feature: x") ?? "", /type is one of/);
    assert.notEqual(commitMessageProblem("fix:no space"), null);
    assert.notEqual(commitMessageProblem("Fix(Core): x"), null);
  });

  test("refuses a header longer than 100 characters", () => {
    assert.match(
      commitMessageProblem(`fix: ${"a".repeat(100)}`) ?? "",
      /under 100/,
    );
  });
});
