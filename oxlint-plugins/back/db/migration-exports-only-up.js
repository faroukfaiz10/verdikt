import { readStringLiteral } from "../../kit/ast.js";
import {
  acknowledgementKeys,
  acknowledgementName,
  locateMigration,
  readPropertyKey,
} from "./db-file.js";

const localDeclarations = new Set([
  "VariableDeclaration",
  "FunctionDeclaration",
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
]);

const upShape = "`export async function up(db: Kysely<any>): Promise<void>`";

export const migrationExportsOnlyUp = {
  id: "migration-exports-only-up",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a migration file to export exactly `async function up(db: Kysely<any>): Promise<void>`, no down, and at most an `acknowledged` object of non-empty reasons.",
    },
    schema: [],
  },
  create(context) {
    if (locateMigration(context.filename) === null) return {};
    return {
      Program(program) {
        let ups = 0;
        for (const statement of program.body) {
          if (
            statement.type === "ImportDeclaration" ||
            localDeclarations.has(statement.type)
          )
            continue;
          if (
            statement.type === "ExportNamedDeclaration" &&
            statement.source === null &&
            statement.declaration !== null
          ) {
            ups += checkDeclaration(context, statement.declaration);
            continue;
          }
          if (exportsDown(statement)) {
            context.report({ node: statement, message: downMessage });
            continue;
          }
          context.report({
            node: statement,
            message: statement.type.startsWith("Export")
              ? `A migration exports only ${upShape} and, when it needs one, \`export const ${acknowledgementName} = { ... }\`, declared in place, so the list hands the migrator one step and nothing else.`
              : "A migration runs nothing when it is imported: top-level code would run each time the list loads, not once when the migration applies. Move it into `up`.",
          });
        }
        if (ups === 0) {
          context.report({
            node: program,
            message: `This migration has no ${upShape}, the one step the migrator runs. Declare it.`,
          });
        }
      },
    };
  },
};

const downMessage =
  "Migrations are forward-only, so a migration exports no `down`: a released schema change is undone by a new migration, because a user's database is never rolled back by hand. Remove it.";

function exportsDown(statement) {
  if (statement.type !== "ExportNamedDeclaration") return false;
  return statement.specifiers.some(
    (specifier) =>
      specifier.exported.type === "Identifier" &&
      specifier.exported.name === "down",
  );
}

function checkDeclaration(context, declaration) {
  if (declaration.type === "FunctionDeclaration") {
    const name = declaration.id?.name;
    if (name === "down") {
      context.report({ node: declaration, message: downMessage });
      return 0;
    }
    if (name !== "up") {
      context.report({
        node: declaration,
        message: `\`${name}\` is exported, but a migration exports only ${upShape} and its \`${acknowledgementName}\` reasons. Keep the helper unexported, or move it into its own migration.`,
      });
      return 0;
    }
    checkUp(context, declaration);
    return 1;
  }
  if (declaration.type === "VariableDeclaration") {
    for (const declarator of declaration.declarations) {
      const name =
        declarator.id.type === "Identifier" ? declarator.id.name : null;
      if (name === acknowledgementName && declaration.kind === "const") {
        checkAcknowledgement(context, declarator.init ?? declarator);
      } else if (name === "down") {
        context.report({ node: declarator, message: downMessage });
      } else {
        context.report({
          node: declarator,
          message:
            name === "up"
              ? `Declare \`up\` as ${upShape}, a function declaration, so every migration reads the same way.`
              : `A migration exports only ${upShape} and \`export const ${acknowledgementName} = { ... }\`. Keep this value unexported.`,
        });
      }
    }
    return 0;
  }
  if (
    declaration.type === "TSTypeAliasDeclaration" ||
    declaration.type === "TSInterfaceDeclaration"
  ) {
    context.report({
      node: declaration,
      message: `A migration exports no types: anything reusable in it would tie later code to a frozen step. Keep the type unexported.`,
    });
  }
  return 0;
}

function checkUp(context, declaration) {
  const [parameter, ...extra] = declaration.params;
  const wellTyped =
    declaration.async &&
    !declaration.generator &&
    extra.length === 0 &&
    parameter?.type === "Identifier" &&
    isAnyKysely(parameter.typeAnnotation?.typeAnnotation) &&
    isPromiseOfVoid(declaration.returnType?.typeAnnotation);
  if (wellTyped) return;
  context.report({
    node: declaration,
    message: `Declare \`up\` as ${upShape}: a migration is frozen in time and must not depend on today's table types, which change with later migrations, so its database is \`Kysely<any>\`.`,
  });
}

function typeArgumentsOf(reference) {
  return (reference.typeArguments ?? reference.typeParameters)?.params ?? [];
}

function isReferenceTo(node, name) {
  return (
    node?.type === "TSTypeReference" &&
    node.typeName.type === "Identifier" &&
    node.typeName.name === name
  );
}

function isAnyKysely(node) {
  if (!isReferenceTo(node, "Kysely")) return false;
  const args = typeArgumentsOf(node);
  return args.length === 1 && args[0].type === "TSAnyKeyword";
}

function isPromiseOfVoid(node) {
  if (!isReferenceTo(node, "Promise")) return false;
  const args = typeArgumentsOf(node);
  return args.length === 1 && args[0].type === "TSVoidKeyword";
}

function checkAcknowledgement(context, init) {
  let object = init;
  while (
    object?.type === "TSAsExpression" ||
    object?.type === "TSSatisfiesExpression"
  )
    object = object.expression;
  const shape = `\`export const ${acknowledgementName} = { ${acknowledgementKeys.map((known) => `${known}: "why"`).join(", ")} }\`, with any of these keys`;
  if (object?.type !== "ObjectExpression" || object.properties.length === 0) {
    context.report({
      node: init,
      message: `\`${acknowledgementName}\` is an object literal of reasons, ${shape}, so the lint and the reviewer can read why each exception is safe.`,
    });
    return;
  }
  for (const property of object.properties) {
    const key = property.type === "Property" ? readPropertyKey(property) : null;
    if (key === null || !acknowledgementKeys.includes(key)) {
      context.report({
        node: property,
        message: `\`${acknowledgementName}\` takes only the keys ${listOf(acknowledgementKeys.map((known) => `\`${known}\``))}, each the reason one kind of exception is safe: ${shape}.`,
      });
      continue;
    }
    const reason = readStringLiteral(property.value);
    if (reason === null || reason.trim() === "") {
      context.report({
        node: property,
        message: `\`${acknowledgementName}.${key}\` must be a non-empty string saying why the exception is safe, because an empty reason acknowledges nothing.`,
      });
    }
  }
}

function listOf(words) {
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}
