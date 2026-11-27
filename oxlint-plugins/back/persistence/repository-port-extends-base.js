import { hasFolder, segments } from "../../kit/paths.js";
import {
  collectImportBindings,
  comesFromDddLibrary,
  resolveImportedName,
} from "./import-bindings.js";

export const repositoryPortExtendsBase = {
  id: "repository-port-extends-base",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each repository port of a module to build on RepositoryPort from the DDD library.",
    },
    schema: [],
  },
  create(context) {
    if (!isModuleRepositoryPortFile(context.filename)) return {};
    let bindings = new Map();
    return {
      Program(program) {
        bindings = collectImportBindings(program);
      },
      TSInterfaceDeclaration(node) {
        const name = node.id.name;
        if (!name.endsWith("RepositoryPort")) return;
        if (node.extends.some((heritage) => isDddBase(heritage, bindings))) {
          return;
        }
        context.report({
          node: node.id,
          message: `${name} never extends the RepositoryPort of '@repo/core/libs/ddd/repository.port', so nothing guarantees the save, getById, findAll and delete methods all repositories offer. Redeclare it as \`interface ... extends RepositoryPort<YourAggregate>\` and give each adapter the methods it lacks. For an aggregate that exists once, getById answers with its one permanent id and findAll with a list holding that single instance.`,
        });
      },
      TSTypeAliasDeclaration(node) {
        const name = node.id.name;
        if (!name.endsWith("RepositoryPort")) return;
        context.report({
          node: node.id,
          message: `${name} is declared with \`type\`, and a type alias has no way to extend the RepositoryPort of '@repo/core/libs/ddd/repository.port', so its repository contract goes unchecked. Redeclare it as \`interface ... extends RepositoryPort<YourAggregate>\` instead.`,
        });
      },
    };
  },
};

function isModuleRepositoryPortFile(filename) {
  const fileName = segments(filename).at(-1) ?? "";
  return (
    fileName.endsWith(".repository.port.ts") && hasFolder(filename, "modules")
  );
}

function isDddBase(heritage, bindings) {
  const target = resolveImportedName(heritage.expression, bindings);
  return (
    target?.name === "RepositoryPort" &&
    comesFromDddLibrary(target.source, "repository.port")
  );
}
