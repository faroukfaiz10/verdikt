import { definePlugin } from "../../kit/plugin.js";
import { noDirectQueryHooks } from "./no-direct-query-hooks.js";
import { noRawFetch } from "./no-raw-fetch.js";
import { queriesAndMutationsExportOnlyHooks } from "./queries-and-mutations-export-only-hooks.js";

export default definePlugin("verdikt-data", [
  noDirectQueryHooks,
  noRawFetch,
  queriesAndMutationsExportOnlyHooks,
]);
