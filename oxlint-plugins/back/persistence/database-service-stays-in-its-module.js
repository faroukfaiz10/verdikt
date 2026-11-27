import { moduleSourceVisitors } from "../../kit/module-sources.js";
import {
  isInDatabaseModule,
  locateInCore,
  moduleOfSource,
} from "./core-source.js";

export const databaseServiceStaysInItsModule = {
  id: "database-service-stays-in-its-module",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep DatabaseService inside modules/database: every other module reaches its own tables through the token its tables file declares.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCore(context.filename);
    if (place === null || isInDatabaseModule(place)) return {};
    return moduleSourceVisitors((node, source) => {
      const target = moduleOfSource(source, context.filename, place);
      if (
        target?.moduleName !== "database" ||
        target.rest.join("/") !== "database.service"
      )
        return;
      context.report({
        node,
        message:
          '`DatabaseService` holds the whole database, every table of every module. Outside `modules/database` a module reads and writes only its own tables: declare them in `database/<module>.tables.ts` as `ModuleTables<"task" | ...>` with a `<MODULE>_DB` token, provide it with `CoreDatabaseModule.provideTables(<MODULE>_DB)`, and inject that token in the repository (ADR-0017).',
      });
    });
  },
};
