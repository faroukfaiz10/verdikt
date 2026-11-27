import { suite } from "../../kit/cases.js";
import { plantModules } from "../layout/module-sandbox.js";
import { moduleImportsOnlyItsTables as rule } from "./module-imports-only-its-tables.js";

const claims = (...tables) =>
  `import type { ModuleTables } from "@repo/core/modules/database/database.module";
export const TASK_DB = Symbol("TASK_DB");
export type TaskTables = ModuleTables<${tables.map((table) => `"${table}"`).join(" | ")}>;
`;

const { inCore } = plantModules({
  modules: ["tasks", "comments", "database"],
  files: {
    "tasks/database/tasks.tables.ts": claims("task", "task_session"),
    "comments/database/comments.tables.ts": claims("comment"),
  },
});

const says = {
  whole: /is the type of the whole database/,
  foreign:
    /`comment` is not one of the tables `database\/tasks\.tables\.ts` claims/,
  tablesFile: /is the tables file of the `comments` module/,
  claimed: /`comment` is already claimed by the `comments` module/,
};

suite(rule, {
  accepts: [
    {
      title: "the task mapper imports the task session table type",
      file: inCore("tasks/database/task/task.mapper.ts"),
      source: `import type { TaskSessionTable } from "@repo/db/synced/tables/task-session.table";`,
    },
    {
      title: "the task repository imports its own tables file",
      file: inCore("tasks/database/task/task.repository.ts"),
      source: `import { TASK_DB, type TaskTables } from "@repo/core/modules/tasks/database/tasks.tables";`,
    },
    {
      title: "the tasks tables file claims tables nobody else claims",
      file: inCore("tasks/database/tasks.tables.ts"),
      source: claims("task", "task_session"),
    },
    {
      title: "the database module reads the whole database type",
      file: inCore("database/database.module.ts"),
      source: `import type { SqliteDatabase } from "@repo/db/sqlite/sqlite.database";`,
    },
    {
      title: "a module imports the shared column helpers",
      file: inCore("tasks/database/task/task.mapper.ts"),
      source: `import { VISIBILITY } from "@repo/db/synced-table/synced-table";`,
    },
  ],
  rejects: [
    {
      title: "a repository reads the whole host database type",
      file: inCore("tasks/database/task/task.repository.ts"),
      source: `import type { SqliteDatabase } from "@repo/db/sqlite/sqlite.database";`,
      problems: [{ says: says.whole, line: 1, column: 1 }],
    },
    {
      title: "a mapper reads the synced database type",
      file: inCore("tasks/database/task/task.mapper.ts"),
      source: `import type { SyncedDatabase } from "@repo/db/synced/synced.database";`,
      problems: [{ says: says.whole }],
    },
    {
      title: "the task mapper imports the comment table type",
      file: inCore("tasks/database/task/task.mapper.ts"),
      source: `import type { CommentTable } from "@repo/db/synced/tables/comment.table";`,
      problems: [{ says: says.foreign }],
    },
    {
      title: "the task repository imports the comments tables file",
      file: inCore("tasks/database/task/task.repository.ts"),
      source: `import { COMMENTS_DB } from "@repo/core/modules/comments/database/comments.tables";`,
      problems: [{ says: says.tablesFile }],
    },
    {
      title: "the tasks tables file claims the comment table",
      file: inCore("tasks/database/tasks.tables.ts"),
      source: claims("task", "comment"),
      problems: [{ says: says.claimed, line: 3, column: 48 }],
    },
  ],
});
