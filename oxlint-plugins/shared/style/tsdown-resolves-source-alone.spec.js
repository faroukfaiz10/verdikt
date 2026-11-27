import { suite } from "../../kit/cases.js";
import { tsdownResolvesSourceAlone as rule } from "./tsdown-resolves-source-alone.js";

const config = "/repo/apps/desktop/tsdown.config.ts";
const says = /^`conditionNames` lists more than `"source"`/;

suite(rule, {
  accepts: [
    {
      title: "a build that resolves the source condition alone",
      file: config,
      source: `export default { inputOptions: { resolve: { conditionNames: ["source"] } } };`,
    },
    {
      title: "a build that sets no condition",
      file: config,
      source: `export default { entry: "src/main.ts" };`,
    },
    {
      title: "the same key in a file that is not a tsdown config",
      file: "/repo/apps/desktop/src/main/resolve.ts",
      source: `export const options = { conditionNames: ["import", "node"] };`,
    },
  ],
  rejects: [
    {
      title: "a build that lists the import condition after source",
      file: config,
      source: `export default { inputOptions: { resolve: { conditionNames: ["source", "import", "node", "default"] } } };`,
      problems: [{ says, line: 1 }],
    },
    {
      title: "a build without the source condition",
      file: "/repo/packages/core/tsdown.config.ts",
      source: `export default { inputOptions: { resolve: { conditionNames: [] } } };`,
      problems: [{ says }],
    },
    {
      title: "a build that computes its conditions",
      file: config,
      source: `const conditions = ["source"];\nexport default { inputOptions: { resolve: { conditionNames: conditions } } };`,
      problems: [{ says, line: 2 }],
    },
  ],
});
