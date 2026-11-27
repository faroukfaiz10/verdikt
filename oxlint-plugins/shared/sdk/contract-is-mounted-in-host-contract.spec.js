import { suite } from "../../kit/cases.js";
import { contractIsMountedInHostContract as rule } from "./contract-is-mounted-in-host-contract.js";
import { plantSdk } from "./sdk-sandbox.js";

const index = [
  'import { systemContract } from "./system.contract.js";',
  'import { type featureFlagsSchema, featureFlagsContract } from "./feature-flags.contract";',
  'import { healthContract } from "./health.contract.js";',
  'import { loggingContract } from "./logging.contract.js";',
  "",
  "export const hostContract = {",
  "  system: systemContract,",
  '  "featureFlags": featureFlagsContract,',
  "  logs: loggingContract,",
  "};",
  "",
  "export const otherContract = { health: healthContract };",
  "",
].join("\n");
const inTree = plantSdk({ files: { "index.ts": index } });
const inBareTree = plantSdk({});
const source = "export const anyContract = {};";

suite(rule, {
  accepts: [
    {
      title: "a contract imported and mounted under its module name",
      file: inTree("system.contract.ts"),
      source,
    },
    {
      title:
        "a kebab-case contract imported without extension and mounted under a quoted key",
      file: inTree("feature-flags.contract.ts"),
      source,
    },
    {
      title: "a file that is not a contract",
      file: inTree("electron-bridge.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a contract index.ts does not import",
      file: inTree("sessions.contract.ts"),
      source,
      problems: [
        {
          says: /`src\/index\.ts` does not import `sessionsContract` from `\.\/sessions\.contract\.js`/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "a contract imported but mounted outside hostContract",
      file: inTree("health.contract.ts"),
      source,
      problems: [
        {
          says: /`hostContract` in `src\/index\.ts` has no `health: healthContract` entry/,
        },
      ],
    },
    {
      title: "a contract mounted under a key that is not its module name",
      file: inTree("logging.contract.ts"),
      source,
      problems: [{ says: /has no `logging: loggingContract` entry/ }],
    },
    {
      title: "a contract in an sdk without index.ts",
      file: inBareTree("system.contract.ts"),
      source,
      problems: [{ says: /does not import `systemContract`/ }],
    },
  ],
});
