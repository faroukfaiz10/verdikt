import { segments } from "../../kit/paths.js";

const cqrsPackage = "@nestjs/cqrs";

export const messageKinds = {
  query: {
    base: "Query",
    decorator: "QueryHandler",
    handlerInterface: "IQueryHandler",
    legacyInterface: "IQuery",
  },
  command: {
    base: "Command",
    decorator: "CommandHandler",
    handlerInterface: "ICommandHandler",
    legacyInterface: "ICommand",
  },
};

const specEnding = /\.spec\.ts$/;

export function readMessageFileKind(filename) {
  const fileName = segments(filename).at(-1) ?? "";
  if (specEnding.test(fileName)) return null;
  if (fileName.endsWith(".query.ts")) return "query";
  if (fileName.endsWith(".command.ts")) return "command";
  return null;
}

export function locateCoreHandler(filename) {
  const parts = segments(filename);
  const modulesIndex = parts.lastIndexOf("modules");
  if (
    modulesIndex < 3 ||
    parts.slice(modulesIndex - 3, modulesIndex).join("/") !==
      "packages/core/src"
  )
    return null;
  const [moduleName, folder, name, fileName, ...rest] = parts.slice(
    modulesIndex + 1,
  );
  if (rest.length > 0 || fileName === undefined) return null;
  const kind =
    folder === "queries" ? "query" : folder === "commands" ? "command" : null;
  if (kind === null || fileName !== `${name}.${kind}-handler.ts`) return null;
  return {
    moduleName,
    kind,
    moduleDirectory: parts.slice(0, modulesIndex + 2),
    specifier: `@repo/core/modules/${moduleName}/${folder}/${name}/${name}.${kind}-handler`,
  };
}

export function collectImportSources(program) {
  const sources = new Map();
  for (const statement of program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const specifier of statement.specifiers) {
      sources.set(specifier.local.name, {
        source: statement.source.value,
        imported:
          specifier.type === "ImportSpecifier"
            ? (specifier.imported.name ?? specifier.imported.value)
            : null,
      });
    }
  }
  return sources;
}

export function isFromCqrs(sources, localName, importedName) {
  const binding = sources.get(localName);
  return (
    binding !== undefined &&
    binding.source === cqrsPackage &&
    binding.imported === importedName
  );
}

export function typeArgumentsOf(node) {
  return (node?.typeArguments ?? node?.typeParameters)?.params ?? [];
}

export function readHandlerDecorator(classNode) {
  for (const decorator of classNode.decorators ?? []) {
    const call = decorator.expression;
    if (call?.type !== "CallExpression" || call.callee.type !== "Identifier")
      continue;
    const kind = Object.keys(messageKinds).find(
      (candidate) => messageKinds[candidate].decorator === call.callee.name,
    );
    if (kind === undefined) continue;
    const [message] = call.arguments;
    return {
      kind,
      decorator,
      message: message?.type === "Identifier" ? message.name : null,
    };
  }
  return null;
}
