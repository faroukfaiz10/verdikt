import { hasFolder } from "../../kit/paths.js";

export const domainNeverReadsTheClock = {
  id: "domain-never-reads-the-clock",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep new Date() and Date.now() out of the DDD base classes and the domain folders, which receive the instant instead.",
    },
    schema: [],
  },
  create(context) {
    if (!readsNoClock(context.filename)) return {};
    return {
      NewExpression(node) {
        if (isDate(node.callee) && node.arguments.length === 0) {
          context.report({ node, message: explainClockRead("new Date()") });
        }
      },
      CallExpression(node) {
        if (isDate(node.callee)) {
          context.report({ node, message: explainClockRead("Date()") });
        } else if (isDateNow(node.callee)) {
          context.report({ node, message: explainClockRead("Date.now()") });
        }
      },
    };
  },
};

function readsNoClock(filename) {
  return (
    typeof filename === "string" &&
    (hasFolder(filename, "domain") || hasFolder(filename, "libs/ddd"))
  );
}

function isDate(node) {
  return node.type === "Identifier" && node.name === "Date";
}

function isDateNow(node) {
  return (
    node.type === "MemberExpression" &&
    !node.computed &&
    isDate(node.object) &&
    node.property.type === "Identifier" &&
    node.property.name === "now"
  );
}

function explainClockRead(read) {
  return (
    `${read} reads the clock inside the domain. ` +
    "The dates a sync compares field by field must all come from one clock that a test can set. " +
    "Take the instant as an argument, `at: Date`, and let the command that calls you read it from ClockService."
  );
}
