import { reportOnWholeFile } from "../../kit/plugin.js";
import {
  dialects,
  isSpecFile,
  locateInDbSource,
  migrationFileName,
} from "./db-file.js";

const fixedFolders = new Map([
  ["migrator", "database-migrator.ts"],
  ["synced-table", "synced-table.ts"],
  ["table-columns", "table-columns.ts"],
]);

const SYNCED_FOLDER = "synced";
const tableFileName = /^[a-z0-9]+(?:-[a-z0-9]+)*\.table\.ts$/;
const knownFolders =
  "`migrator/`, `synced-table/`, `table-columns/`, `synced/`, `sqlite/` and `postgres/`";

export const srcHoldsOnlyKnownFiles = {
  id: "src-holds-only-known-files",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict packages/db/src to migrator/, synced-table/, table-columns/, synced/ holding the synced database type and a tables/ folder, and one folder per dialect holding its migration list, its database type, its specs, a tables/ folder of kebab-name.table.ts files and a migrations/ folder of NNNN-kebab-name.ts files.",
    },
    schema: [],
  },
  create(context) {
    return reportOnWholeFile(
      context,
      describeUnknownFile(locateInDbSource(context.filename)),
    );
  },
};

function describeUnknownFile(place) {
  if (place === null) return null;
  const { folders, fileName, path } = place;
  if (folders.length === 0) {
    return `\`${path}\` sits at the root of \`packages/db/src\`, which holds only the folders ${knownFolders}, so every import names what it reaches. Move it into one of them.`;
  }
  const [folder] = folders;
  const fixedFile = fixedFolders.get(folder);
  if (fixedFile !== undefined) {
    if (
      folders.length === 1 &&
      (fileName === fixedFile || isSpecFile(fileName))
    )
      return null;
    return `\`${path}\` is not a file \`${folder}/\` holds: only \`${fixedFile}\` and its specs, because the folder is one module. Put it in the module file, or add its slot to this rule on purpose.`;
  }
  if (folder === SYNCED_FOLDER) {
    return describeTablesFolderFile(place);
  }
  if (!dialects.includes(folder)) {
    return `\`${path}\` sits in \`${folder}/\`, a folder \`packages/db/src\` does not have: it holds only ${knownFolders}, so a new folder is a design change made by editing this rule on purpose.`;
  }
  if (folders.length === 2 && folders[1] === "tables") {
    return describeTableFile(place);
  }
  if (folders.length === 1) {
    if (
      fileName === `${folder}.migrations.ts` ||
      fileName === `${folder}.database.ts` ||
      isSpecFile(fileName)
    )
      return null;
    return `\`${path}\` is not a file \`${folder}/\` holds: only \`${folder}.migrations.ts\` (the migration list), \`${folder}.database.ts\` (the table types), specs and the \`migrations/\` folder, so the dialect reads at a glance. Move it or rename it.`;
  }
  if (folders.length === 2 && folders[1] === "migrations") {
    if (migrationFileName.test(fileName)) return null;
    return `\`${path}\` is not named \`NNNN-kebab-name.ts\`: \`${folder}/migrations/\` holds only migrations, one per file, named with four digits and a kebab-case name such as \`0001-create-note.ts\`, so the file name is the migration name the database records and the order reads from the folder. Rename it, and keep specs in \`${folder}/\`.`;
  }
  return `\`${path}\` sits in a subfolder \`${folder}/\` does not have: a dialect holds only a flat \`migrations/\` folder and a flat \`tables/\` folder. Move it up.`;
}

function describeTablesFolderFile(place) {
  const { folders, fileName, path } = place;
  if (folders.length === 2 && folders[1] === "tables") {
    return describeTableFile(place);
  }
  if (folders.length === 1) {
    if (fileName === "synced.database.ts" || isSpecFile(fileName)) return null;
    return `\`${path}\` is not a file \`synced/\` holds: only \`synced.database.ts\` (the tables both databases share), specs and the \`tables/\` folder, because each dialect keeps its own migration list (ADR-0002). Move it or rename it.`;
  }
  return `\`${path}\` sits in a subfolder \`synced/\` does not have: it holds only a flat \`tables/\` folder. Move it up.`;
}

function describeTableFile({ folders, fileName, path }) {
  if (tableFileName.test(fileName)) return null;
  return `\`${path}\` is not named \`kebab-name.table.ts\`: \`${folders.join("/")}/\` holds only table types, one table per file, named after the table in kebab case, such as \`task-session.table.ts\` for \`task_session\`, so a module can import exactly its own tables. Rename it.`;
}
