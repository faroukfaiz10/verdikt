import {
  isRunnerFolder,
  knownFolders,
  listInBackticks,
  locateInCoreModule,
  reportWholeFile,
} from "./core-module.js";

export const moduleRootHoldsKnownFolders = {
  id: "module-root-holds-known-folders",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict the folders directly under a core module to the shared folder vocabulary.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    return reportWholeFile(context, describeUnknownFolder(place));
  },
};

function describeUnknownFolder(place) {
  if (place === null || place.folder === null) return null;
  if (knownFolders.includes(place.folder)) return null;
  if (isRunnerFolder(place.directory, place.folder)) return null;
  return `The folder \`${place.moduleName}/${place.folder}/\` is not part of the core module vocabulary (${listInBackticks(knownFolders)}), and holds no \`${place.folder}.runner.ts\` that would make it the runner of a part that runs in a process of its own. When every module sticks to those words, a reader finds the same kind of code in the same place everywhere. Move the file into a listed folder, or propose the new word in the layout plugin's folder list.`;
}
