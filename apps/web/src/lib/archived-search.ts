import {
  type SearchSchemaInput,
  stripSearchParams,
} from "@tanstack/react-router";

export type ArchivedSearch = { aq: string };

export const archivedSearchMiddlewares = [
  stripSearchParams<ArchivedSearch>({ aq: "" }),
];

export function validateArchivedSearch(
  search: Partial<ArchivedSearch> & SearchSchemaInput,
): ArchivedSearch {
  return { aq: typeof search.aq === "string" ? search.aq : "" };
}
