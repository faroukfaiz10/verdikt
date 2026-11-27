import { hasFolder, segments } from "../../kit/paths.js";
import { labelClass } from "./class-label.js";
import {
  collectImportBindings,
  comesFromDddLibrary,
  resolveImportedName,
} from "./import-bindings.js";

export const mapperImplementsMapperInterface = {
  id: "mapper-implements-mapper-interface",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each class of a mapper file to implement a DDD mapper interface.",
    },
    schema: [],
  },
  create(context) {
    if (!isDomainMapperFile(context.filename)) return {};
    let bindings = new Map();
    return {
      Program(program) {
        bindings = collectImportBindings(program);
      },
      ClassDeclaration(node) {
        if (node.abstract) return;
        const methods = listPersistenceMethods(node);
        const interfaces = listMapperInterfaces(node, bindings);
        const label = labelClass(node);
        if (interfaces.length === 0) {
          context.report({
            node: node.id ?? node,
            message: `${describeMissingInterface(label, methods)} ${mapperGuidance()}`,
          });
          return;
        }
        if (methods.length === 0) return;
        if (!interfaces.every((name) => name === "MapperVO")) return;
        context.report({
          node: node.id ?? node,
          message: `${label} defines ${quoteMethods(methods)}, yet MapperVO is the only mapper interface it implements, and MapperVO has no toDomain or toPersistence. A class that loads or saves an entity needs Mapper or PersistenceMapper.`,
        });
      },
    };
  },
};

function isDomainMapperFile(filename) {
  const fileName = segments(filename).at(-1) ?? "";
  return fileName.endsWith(".mapper.ts") && !hasFolder(filename, "adapters");
}

function listPersistenceMethods(classNode) {
  const methods = [];
  for (const member of classNode.body.body) {
    if (member.type !== "MethodDefinition" || member.computed) continue;
    if (member.key.type !== "Identifier") continue;
    if (member.key.name === "toDomain" || member.key.name === "toPersistence") {
      methods.push(member.key.name);
    }
  }
  return methods;
}

function listMapperInterfaces(classNode, bindings) {
  const names = [];
  for (const clause of classNode.implements ?? []) {
    const target = resolveImportedName(clause.expression, bindings);
    if (!target || !isMapperInterfaceName(target.name)) continue;
    if (comesFromDddLibrary(target.source, "mapper.interface")) {
      names.push(target.name);
    }
  }
  return names;
}

function isMapperInterfaceName(name) {
  return ["Mapper", "PersistenceMapper", "MapperVO"].includes(name);
}

function quoteMethods(methods) {
  return methods.map((method) => `'${method}'`).join(" and ");
}

function describeMissingInterface(label, methods) {
  if (methods.length === 0) {
    return `${label} implements no mapper interface from the DDD library.`;
  }
  return `${label} defines ${quoteMethods(methods)} but implements no mapper interface from the DDD library.`;
}

function mapperGuidance() {
  return "Mapper files hold DDD mappers only, and the compiler can pin the shapes they convert only through an interface from '@repo/core/libs/ddd/mapper.interface': use Mapper<Entity, Record, Response> for an entity exposed through a response DTO, PersistenceMapper<Entity, Record> when no such DTO exists, or MapperVO<ValueObject, Response> for a value object. A class matching none of these is a translator rather than a mapper: give it a name describing its output, or relocate it into an adapters/ folder.";
}
