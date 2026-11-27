import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  classifyModule,
  isAsciiLetterOrDigit,
  listCapabilityFolders,
  locateInCoreModule,
  reportWholeFile,
} from "./core-module.js";

export const technicalModuleIsNamedForItsPort = {
  id: "technical-module-is-named-for-its-port",
  meta: {
    type: "problem",
    docs: {
      description:
        "Make a technical core module own a port, and an injection token, that carry its own name.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    if (place === null || !place.isModuleFile) return {};
    const { kind } = classifyModule(place.directory, place.moduleName);
    if (kind !== "technical") return {};
    return reportWholeFile(context, judgeOwnPort(place));
  },
};

const namingPrinciple =
  "Technical modules take the name of the capability they offer, not of a vendor, and that name matches their injection token.";

function judgeOwnPort({ moduleName, directory }) {
  const portPath = `adapters/${moduleName}/${moduleName}.port.ts`;
  const portFile = join(directory, portPath);
  if (!existsSync(portFile)) {
    return describeMissingPort(moduleName, portPath, directory);
  }
  const expectedToken = `${moduleName.split("-").join("_").toUpperCase()}_PORT`;
  if (exportsConstNamed(readFileSync(portFile, "utf8"), expectedToken)) {
    return null;
  }
  return `\`${portPath}\` in technical core module \`${moduleName}\` has no \`export const ${expectedToken}\`. ${namingPrinciple} Call the token \`${expectedToken}\`, or give the module the name its port's token already uses.`;
}

function describeMissingPort(moduleName, portPath, directory) {
  const folders = listCapabilityFolders(directory).map(
    (folder) => `\`adapters/${folder}/\``,
  );
  const present =
    folders.length === 0
      ? "not a single capability folder"
      : `only ${folders.join(", ")}`;
  return `Technical core module \`${moduleName}\` lacks a port carrying its own name: \`${portPath}\` does not exist, and \`adapters/\` holds ${present}. ${namingPrinciple} Rename the module after its capability, or bring that capability under \`adapters/${moduleName}/\`; a module that genuinely owns no port goes on the portless technical list, through an ADR amendment.`;
}

function exportsConstNamed(text, token) {
  for (
    let at = text.indexOf("export");
    at !== -1;
    at = text.indexOf("export", at + 1)
  ) {
    const keywordAt = skipWhitespace(text, at + "export".length);
    if (keywordAt === at + "export".length) continue;
    if (!text.startsWith("const", keywordAt)) continue;
    const nameAt = skipWhitespace(text, keywordAt + "const".length);
    if (nameAt === keywordAt + "const".length) continue;
    if (!text.startsWith(token, nameAt)) continue;
    if (!continuesIdentifier(text[nameAt + token.length])) return true;
  }
  return false;
}

function skipWhitespace(text, from) {
  let at = from;
  while (at < text.length && text[at].trim() === "") at += 1;
  return at;
}

function continuesIdentifier(char) {
  return char === "_" || char === "$" || isAsciiLetterOrDigit(char);
}
