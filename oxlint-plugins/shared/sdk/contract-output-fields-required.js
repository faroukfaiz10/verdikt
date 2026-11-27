import { readStaticKey } from "../../kit/ast.js";
import { locateContractFile } from "./sdk-file.js";

const optionalMethods = new Set([
  "optional",
  "nullish",
  "partial",
  "exactOptional",
]);
const looseMethods = new Set(["object", "looseObject"]);
const loosenings = new Set(["passthrough", "loose", "catchall", "strip"]);

export const contractOutputFieldsRequired = {
  id: "contract-output-fields-required",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every schema a contract procedure passes to .output() to be strict and to have no optional field, following the schemas the contract file declares.",
    },
    schema: [],
    messages: {
      optional:
        "An output field is never `.{{method}}()`: the host always sends every field, and one it has no value for is `.nullable()`, so the UI handles `null` instead of guessing whether the field was forgotten.",
      notStrict:
        "An output object is `z.strictObject(...)`, so oRPC rejects a response carrying a field the contract does not declare, and the mapper cannot leak core data unnoticed.",
      loosened:
        "`.{{method}}()` lets an output object carry fields the contract does not declare. Keep it `z.strictObject(...)` and declare each field.",
    },
  },
  create(context) {
    if (locateContractFile(context.filename) === null) return {};
    return {
      Program(program) {
        const declarations = collectDeclarations(program);
        const visited = new Set();
        const reported = new Set();
        const report = (node, messageId, data) => {
          if (reported.has(node)) return;
          reported.add(node);
          context.report({ node, messageId, data });
        };
        const visit = (node) => {
          if (node === null || node === undefined || visited.has(node)) return;
          visited.add(node);
          switch (node.type) {
            case "Identifier":
              visit(declarations.get(node.name));
              return;
            case "CallExpression":
              inspectCall(node, report);
              visit(node.callee);
              for (const argument of node.arguments) visit(argument);
              return;
            case "MemberExpression":
              visit(node.object);
              return;
            case "ObjectExpression":
              for (const property of node.properties)
                visit(
                  property.type === "Property"
                    ? property.value
                    : property.argument,
                );
              return;
            case "ArrayExpression":
              for (const element of node.elements) visit(element);
              return;
            default:
          }
        };
        for (const output of findOutputs(program)) visit(output);
      },
    };
  },
};

function inspectCall(call, report) {
  const { callee } = call;
  if (callee.type !== "MemberExpression") return;
  const method = readStaticKey(callee);
  if (method === null) return;
  if (optionalMethods.has(method)) {
    report(callee.property, "optional", { method });
    return;
  }
  if (
    looseMethods.has(method) &&
    callee.object.type === "Identifier" &&
    callee.object.name === "z"
  ) {
    report(callee.property, "notStrict");
    return;
  }
  if (loosenings.has(method)) report(callee.property, "loosened", { method });
}

function collectDeclarations(program) {
  const declarations = new Map();
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === "Identifier" && declarator.init)
        declarations.set(declarator.id.name, declarator.init);
    }
  }
  return declarations;
}

function findOutputs(program) {
  const outputs = [];
  const walk = (node) => {
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (
      node.type === "CallExpression" &&
      node.callee.type === "MemberExpression" &&
      readStaticKey(node.callee) === "output" &&
      node.arguments.length > 0
    )
      outputs.push(node.arguments[0]);
    for (const [key, child] of Object.entries(node)) {
      if (key !== "parent" && child !== null && typeof child === "object")
        walk(child);
    }
  };
  walk(program.body);
  return outputs;
}
