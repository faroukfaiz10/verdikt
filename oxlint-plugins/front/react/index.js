import { definePlugin } from "../../kit/plugin.js";
import { noFormWatch } from "./no-form-watch.js";
import { noLeakedConditionalRendering } from "./no-leaked-conditional-rendering.js";
import { noManualMemoization } from "./no-manual-memoization.js";
import { noReactLazy } from "./no-react-lazy.js";

export default definePlugin("verdikt-react", [
  noFormWatch,
  noLeakedConditionalRendering,
  noManualMemoization,
  noReactLazy,
]);
