import {
  databaseShapes,
  isAsciiLetterOrDigit,
  isAsciiUppercase,
  listInBackticks,
  locateInCoreModule,
  readFolderSuffix,
  readFolderVocabulary,
  readSourceName,
  reportWholeFile,
  separateLeadingWord,
} from "./core-module.js";

export const folderFileHasAKnownSuffix = {
  id: "folder-file-has-a-known-suffix",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict the trailing word of each core module folder file to the words that folder accepts.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    return reportWholeFile(context, judgeFolderFile(place));
  },
};

function judgeFolderFile(place) {
  if (place === null) return null;
  const vocabulary = readFolderVocabulary(place);
  if (vocabulary === null) return null;
  const source = readSourceName(place.fileName);
  if (source === null) return null;
  const suffix = readFolderSuffix(source.words);
  if (suffix === null || !vocabulary.suffixes.includes(suffix)) {
    return describeUnknownSuffix(place, suffix, vocabulary);
  }
  return place.folder === "database" ? judgeDatabaseShape(place, source) : null;
}

function judgeDatabaseShape(place, source) {
  const { leading: name, trailing: shape } = separateLeadingWord(source.words);
  if (name === "" || !databaseShapes.includes(shape)) {
    return describeUnknownShape(place, shape);
  }
  if (source.extension === ".ts" && isKebabCase(name)) return null;
  return describeMalformedName(place, name, shape);
}

function describeUnknownSuffix(place, suffix, vocabulary) {
  const problem =
    suffix === null
      ? "ends without any suffix"
      : `ends with \`${suffix}\`, a suffix \`${place.folder}/\` does not accept`;
  const table = place.folder === "database" ? "shape" : "suffix";
  return `${introduce(place)} ${problem}. ${describeExpectedName(place.folder, vocabulary)} Readers, and the other layout rules, learn what a file is for from that suffix. Rename the file, merge it into the code that calls it, or propose the new word for the ${table} table.`;
}

function describeUnknownShape(place, shape) {
  return `${introduce(place)} takes the form \`<name>.${shape ?? ""}.ts\`, a pattern \`database/\` rejects. ${describeExpectedName("database")} A qualifier slipped in ahead of the suffix is typically a storage engine or a provider, and that detail then leaks into a name read across the codebase. Prefer \`<name>.repository.ts\`, or \`<name>.in-memory.repository.ts\` for the store a test runs against; anything tied to one engine or provider goes in \`adapters/\` and sits behind a port.`;
}

function describeMalformedName(place, name, shape) {
  const kebab = spellKebabCase(name);
  const proposal =
    kebab === "" ? "" : ` Rename it to \`${kebab}.${shape}.ts\`.`;
  return `${introduce(place)} needs a kebab-case name and a plain \`.ts\` extension. ${describeExpectedName("database")}${proposal}`;
}

function describeExpectedName(folder, vocabulary) {
  if (folder === "database") {
    const shapes = databaseShapes.map((shape) => `\`<name>.${shape}.ts\``);
    return `Under \`database/\`, a file is exactly one of ${shapes.join(", ")}, with a kebab-case \`<name>\` that contains no dot.`;
  }
  const { suffixes } = vocabulary;
  return `Under \`${folder}/\`, a file is called \`<name>.<suffix>.ts\`, the suffix being one of ${listInBackticks(suffixes)}.`;
}

function introduce({ fileName, location }) {
  return `\`${fileName}\` in \`${location}\``;
}

function isKebabCase(name) {
  return name !== "" && spellKebabCase(name) === name;
}

function spellKebabCase(text) {
  return splitIntoWords(text).join("-").toLowerCase();
}

function splitIntoWords(text) {
  const words = [""];
  for (const char of text) {
    const current = words.at(-1);
    if (!isAsciiLetterOrDigit(char)) {
      if (current !== "") words.push("");
    } else if (opensNewWord(current, char)) {
      words.push(char);
    } else {
      words[words.length - 1] = current + char;
    }
  }
  return words.filter((word) => word !== "");
}

function opensNewWord(current, char) {
  return (
    current !== "" &&
    isAsciiUppercase(char) &&
    !isAsciiUppercase(current.at(-1))
  );
}
