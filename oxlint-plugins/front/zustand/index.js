import { definePlugin } from "../../kit/plugin.js";
import { noExportedZustandStore } from "./no-exported-zustand-store.js";
import { noZustandWholeStoreSelect } from "./no-zustand-whole-store-select.js";

export default definePlugin("verdikt-zustand", [
  noExportedZustandStore,
  noZustandWholeStoreSelect,
]);
