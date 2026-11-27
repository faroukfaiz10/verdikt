import { definePlugin } from "../../kit/plugin.js";
import { importsOnlyPublicApi } from "./imports-only-public-api.js";

export default definePlugin("verdikt-core", [importsOnlyPublicApi]);
