import { hasFolder, segments } from "../../kit/paths.js";

export const portDeclaresAnInjectionToken = {
  id: "port-declares-an-injection-token",
  meta: {
    type: "problem",
    docs: {
      description:
        "Ask every port file of a module to export a token created with Symbol() for dependency injection.",
    },
    schema: [],
  },
  create(context) {
    if (!declaresModulePort(context.filename)) return {};
    return {
      Program(program) {
        const initialisers = collectExportedInitialisers(program);
        if (initialisers.some(callsSymbolDirectly)) return;
        context.report({
          node: program,
          message: explainMissingToken(segments(context.filename).at(-1)),
        });
      },
    };
  },
};

function declaresModulePort(filename) {
  return filename.endsWith(".port.ts") && hasFolder(filename, "modules");
}

function collectExportedInitialisers(program) {
  return program.body
    .filter((statement) => statement.type === "ExportNamedDeclaration")
    .map((statement) => statement.declaration)
    .filter((declaration) => declaration?.type === "VariableDeclaration")
    .flatMap((declaration) =>
      declaration.declarations.map((declarator) => declarator.init),
    );
}

function callsSymbolDirectly(expression) {
  const callee =
    expression?.type === "CallExpression" ? expression.callee : null;
  return callee?.type === "Identifier" && callee.name === "Symbol";
}

function explainMissingToken(fileName) {
  return `${fileName} is a port file, but nothing it exports is a Symbol() token for dependency injection. Add \`export const <CAPABILITY>_PORT = Symbol("<CAPABILITY>_PORT")\` beside the port interface and bind the adapter to it in the module; otherwise consumers have no token to ask for and inject the adapter class itself.`;
}
