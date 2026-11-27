import { segments } from "../../kit/paths.js";
import { labelClass } from "./class-label.js";
import {
  collectImportBindings,
  comesFromDddLibrary,
  resolveImportedName,
} from "./import-bindings.js";
import { joinAsPascal } from "./pascal-case.js";

export const mapperResponseDtoMatchesMapper = {
  id: "mapper-response-dto-matches-mapper",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require an entity mapper's toResponse to return the response DTO named after its mapper file.",
    },
    schema: [],
  },
  create(context) {
    const fileName = segments(context.filename).at(-1) ?? "";
    if (!fileName.endsWith(".mapper.ts")) return {};
    const stem = fileName.slice(0, fileName.length - ".mapper.ts".length);
    const convention = {
      stem,
      dtoName: `${joinAsPascal(stem, "-_.")}ResponseDto`,
      dtoModule: `${stem}.response.dto`,
    };
    let bindings = new Map();
    return {
      Program(program) {
        bindings = collectImportBindings(program);
      },
      ClassDeclaration(node) {
        if (node.abstract || !implementsEntityMapper(node, bindings)) return;
        const toResponse = findToResponse(node);
        if (!toResponse) return;
        const returned = toResponse.value.returnType?.typeAnnotation;
        if (returnsConventionalDto(returned, bindings, convention)) return;
        context.report({
          node: toResponse.key,
          message: `${labelClass(node)}.toResponse gives back ${describeReturnedType(returned, bindings)}, while the entity of this mapper should answer with ${convention.dtoName}. Put \`export class ${convention.dtoName}\` in ${convention.dtoModule}.ts, in the folder of this mapper, and use it as the return type of toResponse. An entity without a DTO so far calls for PersistenceMapper, which carries no toResponse at all. Helper shapes can share that DTO file under other names; the check concerns the returned type alone.`,
        });
      },
    };
  },
};

function implementsEntityMapper(classNode, bindings) {
  return (classNode.implements ?? []).some((clause) => {
    const target = resolveImportedName(clause.expression, bindings);
    return (
      target?.name === "Mapper" &&
      comesFromDddLibrary(target.source, "mapper.interface")
    );
  });
}

function findToResponse(classNode) {
  return classNode.body.body.find(
    (member) =>
      member.type === "MethodDefinition" &&
      !member.computed &&
      member.key.type === "Identifier" &&
      member.key.name === "toResponse",
  );
}

function returnsConventionalDto(returned, bindings, convention) {
  if (returned?.type !== "TSTypeReference") return false;
  const { typeName } = returned;
  if (typeName.type !== "Identifier" || typeName.name !== convention.dtoName) {
    return false;
  }
  const binding = bindings.get(convention.dtoName);
  if (binding?.form !== "named" || binding.imported !== convention.dtoName) {
    return false;
  }
  return isSiblingDtoModule(binding.source, convention);
}

function isSiblingDtoModule(source, { stem, dtoModule }) {
  return (
    source === `./${dtoModule}` ||
    source.endsWith(`/mappers/${stem}/${dtoModule}`)
  );
}

function describeReturnedType(returned, bindings) {
  if (returned?.type !== "TSTypeReference") return "no named response type";
  const spelled = spellTypeName(returned.typeName);
  const head = findLeftmostName(returned.typeName);
  const binding =
    head.type === "Identifier" ? bindings.get(head.name) : undefined;
  return binding
    ? `${spelled} imported from '${binding.source}'`
    : `${spelled} declared locally`;
}

function spellTypeName(typeName) {
  if (typeName.type === "TSQualifiedName") {
    return `${spellTypeName(typeName.left)}.${typeName.right.name}`;
  }
  return typeName.name ?? "this";
}

function findLeftmostName(typeName) {
  let current = typeName;
  while (current.type === "TSQualifiedName") current = current.left;
  return current;
}
