import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { reportOnWholeFile } from "../../kit/plugin.js";
import { exportedConstInits, locateContractFile } from "./sdk-file.js";

export const contractNamesACoreModule = {
  id: "contract-names-a-core-module",
  meta: {
    type: "problem",
    docs: {
      description:
        "Name every <name>.contract.ts after a core module of packages/core/src/modules and make it export <camelName>Contract.",
    },
    schema: [],
  },
  create(context) {
    const contract = locateContractFile(context.filename);
    if (contract === null || !coreIsInTree(contract)) return {};
    if (!isCoreModule(contract)) {
      return reportOnWholeFile(
        context,
        `\`${contract.fileName}\` names no core module: \`packages/core/src/modules/${contract.moduleName}/\` does not exist. Each contract is the UI's door into one core module, so a reader finds the code behind a procedure from the file name alone. Rename the file after the module it exposes.`,
      );
    }
    const expected = `${contract.camelName}Contract`;
    return {
      Program(program) {
        if (exportedConstInits(program).some(({ name }) => name === expected))
          return;
        context.report({
          node: program,
          message: `\`${contract.fileName}\` does not export \`${expected}\`. \`index.ts\` mounts each contract under its module's name, and one predictable export name keeps that wiring mechanical. Export the contract object as \`export const ${expected} = { … }\`.`,
        });
      },
    };
  },
};

function coreIsInTree({ sourceDirectory }) {
  return existsSync(resolve(sourceDirectory, "../../core/src/modules"));
}

function isCoreModule({ sourceDirectory, moduleName }) {
  const directory = resolve(
    sourceDirectory,
    "../../core/src/modules",
    moduleName,
  );
  return existsSync(directory) && statSync(directory).isDirectory();
}
