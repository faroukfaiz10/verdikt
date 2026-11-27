import {
  listBindingName,
  locateMigrationList,
  migrationImportPrefix,
} from "./db-file.js";

const migrationsTypeSource = "@repo/db/migrator/database-migrator";

export const migrationListOnlyLists = {
  id: "migration-list-only-lists",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require src/<dialect>/<dialect>.migrations.ts to hold only namespace imports of its own migrations, the Migrations type, and one exported <dialect>Migrations object listing them.",
    },
    schema: [],
  },
  create(context) {
    const list = locateMigrationList(context.filename);
    if (list === null) return {};
    const prefix = migrationImportPrefix(list.dialect);
    const binding = listBindingName(list.dialect);
    return {
      Program(program) {
        const migrations = new Set();
        let declared = false;
        for (const statement of program.body) {
          if (statement.type === "ImportDeclaration") {
            const problem = checkImport(statement, prefix, list.dialect);
            if (problem === null) {
              if (statement.specifiers[0]?.type === "ImportNamespaceSpecifier")
                migrations.add(statement.specifiers[0].local.name);
            } else {
              context.report({ node: statement, message: problem });
            }
            continue;
          }
          const object = readListDeclaration(statement, binding);
          if (object === null || declared) {
            context.report({
              node: statement,
              message: `\`${list.path}\` only imports migrations and declares \`export const ${binding}: Migrations = { ... }\`, so the list is all it holds and each migration's code stays in its own file. Move this statement into a migration or into \`migrator/\`.`,
            });
            continue;
          }
          declared = true;
          checkEntries(context, object, migrations, binding);
        }
        if (!declared) {
          context.report({
            node: program,
            message: `\`${list.path}\` declares no \`export const ${binding}: Migrations = { ... }\`, the list the migrator runs. Declare it, even empty.`,
          });
        }
      },
    };
  },
};

function checkImport(statement, prefix, dialect) {
  const source = statement.source.value;
  if (source === migrationsTypeSource) {
    const [specifier] = statement.specifiers;
    const typeOnly =
      statement.importKind === "type" || specifier?.importKind === "type";
    if (
      statement.specifiers.length === 1 &&
      specifier.type === "ImportSpecifier" &&
      readImported(specifier) === "Migrations" &&
      typeOnly
    )
      return null;
    return `The migration list imports only \`type Migrations\` from \`${migrationsTypeSource}\`, the type it is checked against.`;
  }
  if (typeof source === "string" && source.startsWith(prefix)) {
    if (
      statement.specifiers.length === 1 &&
      statement.specifiers[0].type === "ImportNamespaceSpecifier" &&
      statement.importKind !== "type"
    )
      return null;
    return `Import a migration whole, as \`import * as createNote from "${prefix}0001-create-note"\`, so the list hands the migrator its \`up\` without picking pieces of it.`;
  }
  return `The ${dialect} migration list imports only its own migrations from \`${prefix}\` and \`type Migrations\`, because it does nothing but list them; \`${source}\` belongs elsewhere.`;
}

function readImported(specifier) {
  return specifier.imported.type === "Identifier"
    ? specifier.imported.name
    : specifier.imported.value;
}

function readListDeclaration(statement, binding) {
  if (
    statement.type !== "ExportNamedDeclaration" ||
    statement.declaration?.type !== "VariableDeclaration" ||
    statement.declaration.kind !== "const" ||
    statement.declaration.declarations.length !== 1
  )
    return null;
  const [declarator] = statement.declaration.declarations;
  if (declarator.id.type !== "Identifier" || declarator.id.name !== binding)
    return null;
  const annotation = declarator.id.typeAnnotation?.typeAnnotation;
  if (
    annotation?.type !== "TSTypeReference" ||
    annotation.typeName.type !== "Identifier" ||
    annotation.typeName.name !== "Migrations"
  )
    return null;
  return declarator.init?.type === "ObjectExpression" ? declarator.init : null;
}

function checkEntries(context, object, migrations, binding) {
  for (const property of object.properties) {
    if (
      property.type !== "Property" ||
      property.kind !== "init" ||
      property.method ||
      property.shorthand ||
      property.computed ||
      property.key.type !== "Literal" ||
      property.value.type !== "Identifier" ||
      !migrations.has(property.value.name)
    ) {
      context.report({
        node: property,
        message: `Each entry of \`${binding}\` is \`"NNNN-name": binding\`, a quoted migration name mapped to the namespace of the migration file imported under that binding, so the list is data the migrator and this lint can both read.`,
      });
    }
  }
}
