import { suite } from "../../kit/cases.js";
import { contractNamesACoreModule as rule } from "./contract-names-a-core-module.js";
import { plantSdk } from "./sdk-sandbox.js";

const inTree = plantSdk({ modules: ["system", "feature-flags"] });
const withoutCore = plantSdk({});
const says = {
  noModule:
    /names no core module: `packages\/core\/src\/modules\/sessions\/` does not exist/,
  noExport: /does not export `featureFlagsContract`/,
};

suite(rule, {
  accepts: [
    {
      title: "a contract named after a core module, exporting its contract",
      file: inTree("system.contract.ts"),
      source: "export const systemContract = {};",
    },
    {
      title: "a kebab-case module exporting its camelCase contract",
      file: inTree("feature-flags.contract.ts"),
      source:
        "export const flagSchema = 1;\nexport const featureFlagsContract = {};",
    },
    {
      title: "a file that is not a contract",
      file: inTree("electron-bridge.ts"),
      source: "export const DESKTOP_GLOBAL = 'verdiktDesktop';",
    },
    {
      title: "any contract while the tree holds no packages/core",
      file: withoutCore("sessions.contract.ts"),
      source: "export const nothing = 1;",
    },
    {
      title: "a spec of a contract",
      file: inTree("sessions.contract.spec.ts"),
      source: "export const nothing = 1;",
    },
  ],
  rejects: [
    {
      title: "a contract whose module does not exist",
      file: inTree("sessions.contract.ts"),
      source: "export const sessionsContract = {};",
      problems: [{ says: says.noModule, line: 1, column: 1 }],
    },
    {
      title: "a contract exporting the wrong name",
      file: inTree("feature-flags.contract.ts"),
      source: "export const featureFlagContract = {};",
      problems: [{ says: says.noExport }],
    },
    {
      title: "a contract declaring its object without exporting it",
      file: inTree("feature-flags.contract.ts"),
      source: "const featureFlagsContract = {};",
      problems: [{ says: says.noExport }],
    },
  ],
});
