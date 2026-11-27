import { readStaticKey } from "../../kit/ast.js";

const streamProcedure = /^(watch|on)[A-Z0-9]/;

export function readProcedure(call) {
  const { callee } = call;
  if (callee.type !== "MemberExpression" || readStaticKey(callee) !== "handler")
    return null;
  const procedure = callee.object;
  if (procedure.type !== "MemberExpression")
    return { namespace: null, name: null };
  const name = readStaticKey(procedure);
  const namespace =
    procedure.object.type === "MemberExpression"
      ? readStaticKey(procedure.object)
      : null;
  return { namespace, name };
}

export function isStreamProcedure(name) {
  return name !== null && streamProcedure.test(name);
}

export function readContextBinding(callback) {
  const [parameter] = callback.params;
  if (parameter?.type === "Identifier")
    return { kind: "param", name: parameter.name };
  if (parameter?.type !== "ObjectPattern") return null;
  const property = parameter.properties.find(
    (candidate) =>
      candidate.type === "Property" &&
      !candidate.computed &&
      candidate.key.type === "Identifier" &&
      candidate.key.name === "context",
  );
  return property?.value.type === "Identifier"
    ? { kind: "local", name: property.value.name }
    : null;
}

export function unwrapReturned(callback) {
  const { body } = callback;
  if (body.type !== "BlockStatement") return body;
  if (body.body.length !== 1) return null;
  const [statement] = body.body;
  return statement.type === "ReturnStatement" ? statement.argument : null;
}
