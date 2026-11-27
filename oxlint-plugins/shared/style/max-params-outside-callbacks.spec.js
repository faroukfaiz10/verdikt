import { suite } from "../../kit/cases.js";
import { maxParamsOutsideCallbacks as rule } from "./max-params-outside-callbacks.js";

const file = "/repo/apps/web/src/features/tasks/use-tasks.ts";
const tooMany = (name, count) => ({
  says: new RegExp(
    `^\`${name}\` takes ${count} parameters, over the 2 allowed`,
  ),
});

suite(rule, {
  accepts: [
    {
      title: "a function of two parameters",
      file,
      source: "export function pick(task, author) { return [task, author]; }",
    },
    {
      title: "a callback passed inline to a library call",
      file,
      source: "items.reduce((sum, item, index) => sum + item + index, 0);",
    },
    {
      title: "a callback in the options object of a library call",
      file,
      source: [
        "useMutation({",
        "  mutationFn: save,",
        "  onError(error, variables, context) { report(error, variables, context); },",
        "});",
      ].join("\n"),
    },
    {
      title: "a callback in a nested options object",
      file,
      source:
        "createRouter({ hooks: { onMatch: (route, params, search) => log(route, params, search) } });",
    },
    {
      title: "a callback handed to a constructor",
      file,
      source:
        "new Promise((resolve, reject, extra) => run(resolve, reject, extra));",
    },
    {
      title: "a higher limit from the options",
      file,
      source:
        "export function span(from, to, step) { return [from, to, step]; }",
      options: [{ max: 3 }],
    },
  ],
  rejects: [
    {
      title: "a declared function of three parameters",
      file,
      source:
        "export function span(from, to, step) { return [from, to, step]; }",
      problems: [tooMany("span", 3)],
    },
    {
      title: "an arrow assigned to a variable",
      file,
      source: "const span = (from, to, step) => [from, to, step];",
      problems: [tooMany("span", 3)],
    },
    {
      title: "a method of a class",
      file,
      source:
        "class Range { span(from, to, step) { return [from, to, step]; } }",
      problems: [tooMany("span", 3)],
    },
    {
      title:
        "an object literal kept in a variable rather than passed to a call",
      file,
      source:
        "const handlers = { onError(error, variables, context) { return [error, variables, context]; } };",
      problems: [tooMany("onError", 3)],
    },
    {
      title: "a function returned by a callback, which no library calls",
      file,
      source:
        "items.map((item) => (from, to, step) => [item, from, to, step]);",
      problems: [{ says: /^This function takes 3 parameters/ }],
    },
  ],
});
