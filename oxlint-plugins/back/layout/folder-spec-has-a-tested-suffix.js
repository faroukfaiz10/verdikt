import {
  listInBackticks,
  locateInCoreModule,
  readFolderSuffix,
  readFolderVocabulary,
  readSourceName,
  reportWholeFile,
  separateLeadingWord,
  specExceptions,
  testedRootRoles,
} from "./core-module.js";

export const folderSpecHasATestedSuffix = {
  id: "folder-spec-has-a-tested-suffix",
  meta: {
    type: "problem",
    docs: {
      description:
        "Accept a core module spec only when the file it tests has a behavioural suffix.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    return reportWholeFile(context, judgeSpec(place));
  },
};

const specGuidance =
  "Only files with behaviour earn a spec: one aimed at a declarative file either repeats what it declares or exercises logic its name keeps out of sight, and a repository spec runs on the database `VERDIKT_TEST_DATABASE` names (ADR-0017). Remove the spec if it only mirrors declarations, move the logic into a file with a behavioural suffix and cover it there, or propose the new word for the spec-suffix table.";

const contractSpecGuidance =
  " A spec run against every adapter of a port tests those adapters: name it `<capability>-contract.adapter.spec.ts`.";

function judgeSpec(place) {
  if (place === null) return null;
  const source = readSourceName(place.fileName);
  if (source === null || !source.isSpec) return null;
  if (specExceptions.includes(place.modulePath)) return null;
  return place.folder === null
    ? judgeRootSpec(place, source.words)
    : judgeFolderSpec(place, source.words);
}

function judgeRootSpec(place, words) {
  const { trailing: role } = separateLeadingWord(words);
  if (role !== null && testedRootRoles.includes(role)) return null;
  const problem =
    role === null ? "a file with no role" : `a file with the role \`${role}\``;
  return `Spec \`${place.fileName}\`, placed directly in \`${place.moduleName}/\`, covers ${problem}; root specs are limited to ${listInBackticks(testedRootRoles)}. ${specGuidance}`;
}

function judgeFolderSpec(place, words) {
  const vocabulary = readFolderVocabulary(place);
  if (vocabulary === null) return null;
  const suffix = readFolderSuffix(words);
  const { testedSuffixes } = vocabulary;
  if (suffix !== null && testedSuffixes.includes(suffix)) return null;
  const problem =
    suffix === null ? "a file with no suffix" : `a file suffixed \`${suffix}\``;
  const allowance =
    testedSuffixes.length === 0
      ? `\`${place.folder}/\` accepts no spec, whatever the suffix`
      : `\`${place.folder}/\` accepts specs for ${listInBackticks(testedSuffixes)} only`;
  const contractHint = suffix === "port" ? contractSpecGuidance : "";
  return `Spec \`${place.fileName}\` in \`${place.location}\` covers ${problem}; ${allowance}. ${specGuidance}${contractHint}`;
}
