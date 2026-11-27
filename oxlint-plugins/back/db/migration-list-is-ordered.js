import {
  locateMigrationList,
  migrationImportPrefix,
  migrationName,
  readPropertyKey,
} from "./db-file.js";

export const migrationListIsOrdered = {
  id: "migration-list-is-ordered",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each key of a migration list to equal the NNNN-kebab-name of the file its value is imported from, numbered contiguously from 0001 in order.",
    },
    schema: [],
  },
  create(context) {
    const list = locateMigrationList(context.filename);
    if (list === null) return {};
    const prefix = migrationImportPrefix(list.dialect);
    return {
      Program(program) {
        const imported = readMigrationImports(program, prefix);
        let expected = 1;
        for (const object of listObjects(program)) {
          for (const property of object.properties) {
            if (property.type !== "Property") continue;
            const key = readPropertyKey(property);
            if (key === null) continue;
            const problem = describeEntry(key, property, imported, expected);
            if (problem !== null)
              context.report({ node: property, message: problem });
            const number = migrationName.exec(key)?.[1];
            if (number !== undefined) expected = Number(number) + 1;
            else expected += 1;
          }
        }
      },
    };
  },
};

function describeEntry(key, property, imported, expected) {
  const number = migrationName.exec(key)?.[1];
  if (number === undefined) {
    return `\`${key}\` is not a migration name: a key is four digits and a kebab-case name, such as \`0001-create-note\`, because the database records it and the migrator runs the list in the order of these names.`;
  }
  const wanted = String(expected).padStart(4, "0");
  if (number !== wanted) {
    return `\`${key}\` should be numbered \`${wanted}\`: the list counts from \`0001\` with no gap, duplicate or reordering, because the migrator applies migrations sorted by name and a database that already ran later numbers would skip one slipped in before them. Renumber the new migration, never one already released.`;
  }
  const file =
    property.value.type === "Identifier"
      ? imported.get(property.value.name)
      : undefined;
  if (file !== undefined && file !== key) {
    return `\`${key}\` maps to the migration imported from \`${file}\`: a key is the name of the file it lists, so the name the database records leads back to the code that ran.`;
  }
  return null;
}

function readMigrationImports(program, prefix) {
  const imported = new Map();
  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      typeof statement.source.value !== "string" ||
      !statement.source.value.startsWith(prefix)
    )
      continue;
    for (const specifier of statement.specifiers)
      imported.set(
        specifier.local.name,
        statement.source.value.slice(prefix.length),
      );
  }
  return imported;
}

function listObjects(program) {
  const objects = [];
  for (const statement of program.body) {
    if (
      statement.type !== "ExportNamedDeclaration" ||
      statement.declaration?.type !== "VariableDeclaration"
    )
      continue;
    for (const declarator of statement.declaration.declarations)
      if (declarator.init?.type === "ObjectExpression")
        objects.push(declarator.init);
  }
  return objects;
}
