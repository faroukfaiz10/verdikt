import { readStaticKey } from "../../kit/ast.js";
import { typeArgumentsOf } from "./cqrs-file.js";

const busName = /Bus$/;
const transparent = new Set([
  "AwaitExpression",
  "ParenthesizedExpression",
  "TSNonNullExpression",
]);
const casts = new Set([
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSTypeAssertion",
]);

export const busResultIsInferred = {
  id: "bus-result-is-inferred",
  meta: {
    type: "problem",
    docs: {
      description:
        "Let a query or command bus's execute() infer its result from the message: no type arguments on execute, no annotation and no cast on what it returns.",
    },
    schema: [],
    messages: {
      typedExecute:
        "`execute` takes no type arguments: the message extends `Query<T>` or `Command<T>`, so the bus already returns `T`. A type written here can disagree with the handler and the compiler will believe it.",
      annotatedResult:
        "Leave the result of `execute` unannotated: its type comes from the message's base class, and an annotation here can hide a message that forgot to declare it.",
      castResult:
        "Do not cast the result of `execute`: its type comes from the message's base class. If the type is wrong, fix the `Query<T>` or `Command<T>` the message extends.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isBusExecute(node.callee)) return;
        if (typeArgumentsOf(node).length > 0) {
          context.report({ node, messageId: "typedExecute" });
          return;
        }
        let current = node;
        while (transparent.has(current.parent?.type)) current = current.parent;
        const { parent } = current;
        if (casts.has(parent?.type)) {
          context.report({ node: parent, messageId: "castResult" });
          return;
        }
        if (
          parent?.type === "VariableDeclarator" &&
          parent.init === current &&
          parent.id.typeAnnotation
        )
          context.report({ node: parent.id, messageId: "annotatedResult" });
      },
    };
  },
};

function isBusExecute(callee) {
  if (callee.type !== "MemberExpression" || readStaticKey(callee) !== "execute")
    return false;
  const { object } = callee;
  if (object.type === "Identifier") return busName.test(object.name);
  if (object.type === "MemberExpression") {
    const key = readStaticKey(object);
    return key !== null && busName.test(key);
  }
  return false;
}
