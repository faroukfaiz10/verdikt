import { suite } from "../../kit/cases.js";
import { domainNeverReadsTheClock as rule } from "./domain-never-reads-the-clock.js";

const aggregate =
  "packages/core/src/modules/task/domain/task/task.aggregate.ts";
const entityBase = "packages/core/src/libs/ddd/entity.base.ts";

suite(rule, {
  accepts: [
    {
      title: "an aggregate stamps the instant it is given",
      file: aggregate,
      source: "export function done(at: Date) { return { doneAt: at }; }",
    },
    {
      title: "a domain spec builds a fixed instant",
      file: "packages/core/src/modules/task/domain/task/task.aggregate.spec.ts",
      source: 'const at = new Date("2026-03-01T08:00:00Z");',
    },
    {
      title: "a domain file copies a date it holds",
      file: aggregate,
      source: "export const copy = (at: Date) => new Date(at.getTime());",
    },
    {
      title: "a service outside the domain reads the clock",
      file: "packages/core/src/modules/clock/adapters/clock/system-clock.adapter.ts",
      source: "export const now = () => new Date();",
    },
    {
      title: "a local now() is not Date.now()",
      file: aggregate,
      source: "const clock = { now: () => 1 }; export const at = clock.now();",
    },
  ],
  rejects: [
    {
      title: "the entity base reads the clock in its constructor",
      file: entityBase,
      source: "export const now = new Date();",
      problems: [{ says: /new Date\(\) reads the clock/ }],
    },
    {
      title: "an aggregate reads Date.now()",
      file: aggregate,
      source: "export const at = Date.now();",
      problems: [{ says: /Date\.now\(\) reads the clock/ }],
    },
    {
      title: "a value object calls Date() for a string",
      file: "packages/core/src/modules/task/domain/due/due.vo.ts",
      source: "export const at = Date();",
      problems: [{ says: /Date\(\) reads the clock/ }],
    },
  ],
});
