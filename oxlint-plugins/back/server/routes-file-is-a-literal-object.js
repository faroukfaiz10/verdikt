import { readName } from "../../kit/ast.js";
import { locateInServerSource } from "./server-file.js";

export const routesFileIsALiteralObject = {
  id: "routes-file-is-a-literal-object",
  meta: {
    type: "problem",
    docs: {
      description:
        'Require a *.routes.ts file of apps/server/src, such as app.routes.ts, to hold nothing but `export const routes = { key: "path" } as const`.',
    },
    schema: [],
    messages: {
      shape:
        "`{{file}}` holds a single statement, `export const routes = { ... } as const`, so the paths the server answers stay one flat list readable at a glance. Move anything else out of this file.",
      entry:
        'Each entry of `routes` is a plain key and a string literal, such as `health: "health"`, so a path is spelled once and never computed. Write the path out in full.',
    },
  },
  create(context) {
    const place = locateInServerSource(context.filename);
    if (!place?.fileName.endsWith(".routes.ts")) return {};
    const data = { file: place.fileName };
    return {
      Program(program) {
        const object = readRoutesObject(program);
        if (object === null) {
          context.report({ node: program, messageId: "shape", data });
          return;
        }
        for (const property of object.properties)
          if (!isLiteralEntry(property))
            context.report({ node: property, messageId: "entry" });
      },
    };
  },
};

function readRoutesObject(program) {
  if (program.body.length !== 1) return null;
  const [statement] = program.body;
  if (statement.type !== "ExportNamedDeclaration") return null;
  const declaration = statement.declaration;
  if (
    declaration?.type !== "VariableDeclaration" ||
    declaration.kind !== "const" ||
    declaration.declarations.length !== 1
  )
    return null;
  const [declarator] = declaration.declarations;
  if (declarator.id.type !== "Identifier" || declarator.id.name !== "routes")
    return null;
  const { init } = declarator;
  if (
    init?.type !== "TSAsExpression" ||
    init.typeAnnotation.type !== "TSTypeReference" ||
    init.typeAnnotation.typeName.type !== "Identifier" ||
    init.typeAnnotation.typeName.name !== "const" ||
    init.expression.type !== "ObjectExpression"
  )
    return null;
  return init.expression;
}

function isLiteralEntry(property) {
  return (
    property.type === "Property" &&
    property.kind === "init" &&
    !property.computed &&
    !property.method &&
    !property.shorthand &&
    (property.key.type === "Identifier" ||
      (property.key.type === "Literal" &&
        typeof readName(property.key) === "string")) &&
    property.value.type === "Literal" &&
    typeof property.value.value === "string"
  );
}
