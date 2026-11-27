import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  classifyModule,
  locateInCoreModule,
  reportWholeFile,
} from "./core-module.js";

export const businessModuleHasAGlossary = {
  id: "business-module-has-a-glossary",
  meta: {
    type: "problem",
    docs: {
      description:
        "Make every business core module carry a GLOSSARY.md that GLOSSARY-MAP.md links to.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    if (place === null || !place.isModuleFile) return {};
    const { kind } = classifyModule(place.directory, place.moduleName);
    if (kind !== "business") return {};
    return reportWholeFile(context, findGlossaryGap(place));
  },
};

function findGlossaryGap({ moduleName, directory }) {
  const glossaryLink = `./packages/core/src/modules/${moduleName}/GLOSSARY.md`;
  if (!existsSync(join(directory, "GLOSSARY.md"))) {
    return `Business module \`${moduleName}\` has no \`GLOSSARY.md\` next to this file. Its words are the ones issues, tests and code will use, so write them down now: add \`${glossaryLink}\` with the terms this module already relies on, in the format of docs/agents/domain.md, and link it from \`GLOSSARY-MAP.md\`.`;
  }
  if (!mapLinksTo(directory, glossaryLink)) {
    return `\`GLOSSARY-MAP.md\` at the repo root does not point to the glossary of business module \`${moduleName}\`, so nobody reading the map will find it. List the module under \`## Contexts\` as \`- [Name](${glossaryLink}): what it covers\`, and add its relationships with the modules it uses or serves.`;
  }
  return null;
}

function mapLinksTo(moduleDirectory, glossaryLink) {
  const mapFile = resolve(moduleDirectory, "../../../../..", "GLOSSARY-MAP.md");
  if (!existsSync(mapFile)) return false;
  return readFileSync(mapFile, "utf8").includes(`](${glossaryLink})`);
}
