import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { reportOnWholeFile } from "../../kit/plugin.js";
import {
  listBindingName,
  locateMigration,
  migrationImportPrefix,
} from "./db-file.js";

const namespaceImport =
  /\bimport\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*["']([^"']+)["']/g;

export const migrationIsListed = {
  id: "migration-is-listed",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every file of src/<dialect>/migrations/ to be imported and listed under its own name in src/<dialect>/<dialect>.migrations.ts.",
    },
    schema: [],
  },
  create(context) {
    const migration = locateMigration(context.filename);
    if (migration === null) return {};
    return reportOnWholeFile(context, findListingGap(migration));
  },
};

function findListingGap({ sourceDirectory, dialect, name }) {
  const listPath = `${dialect}/${dialect}.migrations.ts`;
  const listFile = join(sourceDirectory, dialect, `${dialect}.migrations.ts`);
  const list = existsSync(listFile) ? readFileSync(listFile, "utf8") : "";
  const specifier = `${migrationImportPrefix(dialect)}${name}`;
  const binding = [...list.matchAll(namespaceImport)].find(
    ([, , source]) => source === specifier,
  )?.[1];
  if (binding === undefined) {
    return `\`src/${listPath}\` does not import this migration, so the migrator never runs it. Add \`import * as <name> from "${specifier}"\` and the entry \`"${name}": <name>\` at the end of \`${listBindingName(dialect)}\`.`;
  }
  const entry = new RegExp(
    `["']${escape(name)}["']\\s*:\\s*${escape(binding)}\\b`,
  );
  if (!entry.test(list)) {
    return `\`src/${listPath}\` imports this migration but has no \`"${name}": ${binding}\` entry, so the migrator never runs it. Add the entry at the end of \`${listBindingName(dialect)}\`.`;
  }
  return null;
}

function escape(text) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
