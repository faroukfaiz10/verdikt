import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { reportOnWholeFile } from "../../kit/plugin.js";
import { locateContractFile } from "./sdk-file.js";

const hostContractStart = /\bhostContract\b[^=]*=\s*\{/;
const importStatement =
  /\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;

export const contractIsMountedInHostContract = {
  id: "contract-is-mounted-in-host-contract",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require src/index.ts to import every *.contract.ts and mount its <camelName>Contract under key <camelName> of hostContract.",
    },
    schema: [],
  },
  create(context) {
    const contract = locateContractFile(context.filename);
    if (contract === null) return {};
    return reportOnWholeFile(context, findMountGap(contract));
  },
};

function findMountGap({ sourceDirectory, fileName, moduleName, camelName }) {
  const binding = `${camelName}Contract`;
  const indexFile = join(sourceDirectory, "index.ts");
  const index = existsSync(indexFile) ? readFileSync(indexFile, "utf8") : "";
  if (!importsBinding(index, moduleName, binding)) {
    return `\`src/index.ts\` does not import \`${binding}\` from \`./${moduleName}.contract.js\`, so the host never serves this contract and the UI client never sees it. Import it in \`index.ts\` and mount it as \`${camelName}: ${binding}\` in \`hostContract\`.`;
  }
  if (!mountsBinding(readHostContractBody(index), camelName, binding)) {
    return `\`hostContract\` in \`src/index.ts\` has no \`${camelName}: ${binding}\` entry, so the procedures of \`${fileName}\` are reachable by neither the host router nor the UI client. Add the entry under the module's own name.`;
  }
  return null;
}

function importsBinding(index, moduleName, binding) {
  const specifiers = new Set(
    ["", ".js", ".ts"].map(
      (extension) => `./${moduleName}.contract${extension}`,
    ),
  );
  for (const [, names, specifier] of index.matchAll(importStatement)) {
    if (!specifiers.has(specifier)) continue;
    const imported = names
      .split(",")
      .map((name) => name.trim().replace(/^type\s+/, ""));
    if (imported.includes(binding)) return true;
  }
  return false;
}

function readHostContractBody(index) {
  const start = hostContractStart.exec(index);
  if (start === null) return "";
  const open = start.index + start[0].length;
  let depth = 1;
  for (let cursor = open; cursor < index.length; cursor += 1) {
    if (index[cursor] === "{") depth += 1;
    if (index[cursor] === "}") depth -= 1;
    if (depth === 0) return index.slice(open, cursor);
  }
  return "";
}

function mountsBinding(body, camelName, binding) {
  return new RegExp(
    `(^|[\\s,{])["']?${camelName}["']?\\s*:\\s*${binding}\\b`,
  ).test(body);
}
