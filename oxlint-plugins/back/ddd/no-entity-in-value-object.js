import { anchorBlockFile } from "./folder-listing.js";
import {
  collectExportedClasses,
  collectFieldTypeNames,
  collectPropsDeclarations,
  mapImportedNamesToSources,
  readBareBaseClassName,
  readPropsArgumentName,
} from "./type-shapes.js";

export const noEntityInValueObject = {
  id: "no-entity-in-value-object",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep entities and aggregates out of the props of a value object.",
    },
    schema: [],
  },
  create(context) {
    const anchor = anchorBlockFile(context.filename, "vo");
    if (anchor === null) return {};
    return {
      Program(program) {
        const sourceByName = mapImportedNamesToSources(program);
        for (const declaration of selectValueObjectProps(
          anchor.role,
          program,
        )) {
          for (const name of collectFieldTypeNames(declaration)) {
            if (!pointsToIdentifiedBlock(sourceByName.get(name))) continue;
            context.report({
              node: declaration,
              message: explainIdentityInValue(declaration.id.name, name),
            });
          }
        }
      },
    };
  },
};

function selectValueObjectProps(role, program) {
  const declarations = collectPropsDeclarations(program);
  if (role === "types") return declarations;
  const propsName = findValueObjectPropsName(program);
  return declarations.filter(
    (declaration) => declaration.id.name === propsName,
  );
}

function findValueObjectPropsName(program) {
  const valueObject = collectExportedClasses(program).find(
    (candidate) =>
      readBareBaseClassName(candidate) === "ValueObject" &&
      readPropsArgumentName(candidate)?.endsWith("Props"),
  );
  return valueObject === undefined ? null : readPropsArgumentName(valueObject);
}

function pointsToIdentifiedBlock(source) {
  return (
    source !== undefined &&
    (source.endsWith(".entity") || source.endsWith(".aggregate"))
  );
}

function explainIdentityInValue(propsName, typeName) {
  return (
    `${propsName} feeds a value object while ${typeName} has an identity of its own. ` +
    "Equality by fields stops making sense once a mutable, stored object sits inside an immutable value. " +
    `Keep only its id or the fields you read, and hand ${typeName} as an argument to the methods that need it.`
  );
}
