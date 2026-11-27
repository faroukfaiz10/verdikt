import {
  COMMENT_THREAD_COLUMNS,
  type CommentThreadTable,
} from "@repo/db/synced/tables/comment-thread.table";
import {
  COMMENT_COLUMNS,
  type CommentTable,
} from "@repo/db/synced/tables/comment.table";
import {
  DOCUMENT_COLUMNS,
  type DocumentTable,
} from "@repo/db/synced/tables/document.table";
import {
  TASK_COLUMNS,
  type TaskTable,
} from "@repo/db/synced/tables/task.table";
import type { DatabaseColumns } from "@repo/db/table-columns/table-columns";

export interface SyncedDatabase {
  task: TaskTable;
  comment_thread: CommentThreadTable;
  comment: CommentTable;
  document: DocumentTable;
}

export const SYNCED_COLUMNS = {
  task: TASK_COLUMNS,
  comment_thread: COMMENT_THREAD_COLUMNS,
  comment: COMMENT_COLUMNS,
  document: DOCUMENT_COLUMNS,
} as const satisfies DatabaseColumns<SyncedDatabase>;
