import {
  listInBackticks,
  locateInCoreModule,
  readSourceName,
  reportWholeFile,
  rootRoles,
  separateLeadingWord,
} from "./core-module.js";

export const moduleRootFileIsModulePrefixed = {
  id: "module-root-file-is-module-prefixed",
  meta: {
    type: "problem",
    docs: {
      description:
        "Reserve the top level of a core module for module-wide `<module>.<role>.ts` files whose role is on the closed list.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    return reportWholeFile(context, judgeRootFile(place));
  },
};

function judgeRootFile(place) {
  if (place === null || place.folder !== null) return null;
  const source = readSourceName(place.fileName);
  if (source === null) return null;
  const { leading: prefix, trailing: role } = separateLeadingWord(source.words);
  if (prefix !== place.moduleName) return describeForeignPrefix(place);
  if (role !== null && rootRoles.includes(role)) return null;
  return describeUnknownRole(place, role);
}

function describeForeignPrefix({ fileName, moduleName }) {
  return `\`${fileName}\` sits directly in \`${moduleName}/\` without starting with \`${moduleName}.\`, the name of the module. That spot is kept for files about the whole module, like \`${moduleName}.module.ts\` or \`${moduleName}.service.ts\`. When the file does concern the whole module, call it \`${moduleName}.<role>.ts\`; when it does not, give it a home in the folder that fits its job.`;
}

function describeUnknownRole({ fileName, moduleName }, role) {
  const problem =
    role === null
      ? "has no role after the module name"
      : `uses the role \`${role}\`, which no root file may take`;
  return `\`${fileName}\` begins with \`${moduleName}\` but ${problem}. Root roles are limited to ${listInBackticks(rootRoles)}. Port types, exceptions and constants ship with their port, and filters or interceptors go under \`middleware/\`. Pick an allowed role, or relocate the file to the folder it belongs in.`;
}
