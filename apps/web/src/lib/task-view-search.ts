import {
  retainSearchParams,
  type SearchSchemaInput,
  stripSearchParams,
} from "@tanstack/react-router";

import type { DocumentView } from "~/lib/document-view";

export type TaskViewSearch = { view: DocumentView; rename: boolean };

export const taskViewSearchMiddlewares = [
  stripSearchParams<TaskViewSearch>({ view: "grid", rename: false }),
  retainSearchParams<TaskViewSearch>(["view"]),
];

export function validateTaskViewSearch(
  search: Partial<TaskViewSearch> & SearchSchemaInput,
): TaskViewSearch {
  return {
    view: search.view === "list" ? "list" : "grid",
    rename: search.rename === true,
  };
}
