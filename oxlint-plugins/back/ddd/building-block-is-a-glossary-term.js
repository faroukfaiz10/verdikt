import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { locateModuleFile, parseBlockFileName } from "./block-file-names.js";

export const buildingBlockIsAGlossaryTerm = {
  id: "building-block-is-a-glossary-term",
  meta: {
    type: "problem",
    docs: {
      description:
        "Name every aggregate and entity after a term of its module's GLOSSARY.md, never after a synonym the glossary rules out.",
    },
    schema: [],
  },
  create(context) {
    const place = locateModuleFile(context.filename);
    const block = place.insideDomain
      ? parseBlockFileName(place.fileName)
      : null;
    if (block === null || block.kind === "vo") return {};
    const glossaryFile = findModuleGlossary(context.filename);
    if (glossaryFile === null) return {};
    const message = judgeBlockName(
      block,
      readGlossaryWords(readFileSync(glossaryFile, "utf8")),
    );
    if (message === null) return {};
    return {
      Program(program) {
        context.report({ node: program, message });
      },
    };
  },
};

function findModuleGlossary(filename) {
  for (
    let folder = dirname(filename);
    dirname(folder) !== folder;
    folder = dirname(folder)
  ) {
    if (basename(dirname(folder)) !== "modules") continue;
    const candidate = join(folder, "GLOSSARY.md");
    return existsSync(candidate) ? candidate : null;
  }
  return null;
}

function judgeBlockName({ kind, radical }, { terms, avoided }) {
  const spoken = radical.split("-").join(" ");
  const preferred = avoided.get(radical);
  if (preferred !== undefined) {
    return `The ${kind} \`${radical}\` is named with "${spoken}", a word this module's GLOSSARY.md rules out in favour of "${preferred}". One concept keeps one name in code, tests and talk: rename the ${kind} after "${preferred}", or change the glossary first if the domain really moved.`;
  }
  if (terms.has(radical)) return null;
  return `The ${kind} \`${radical}\` names a concept that this module's GLOSSARY.md does not define. Every aggregate and entity is a word of the domain: add "${spoken}" to the glossary with its one-line meaning and the synonyms to avoid, or rename the ${kind} after a term that is already there.`;
}

function readGlossaryWords(text) {
  const terms = new Set();
  const avoided = new Map();
  for (const { term, lines } of readTermSections(text)) {
    terms.add(toFileWord(term));
    for (const line of lines) {
      if (!line.startsWith("_Avoid_:")) continue;
      for (const synonym of line.slice("_Avoid_:".length).split(",")) {
        const word = toFileWord(synonym);
        if (word !== "") avoided.set(word, term);
      }
    }
  }
  return { terms, avoided };
}

function readTermSections(text) {
  const sections = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const term = readTermHeading(line);
    if (term === null) sections.at(-1)?.lines.push(line);
    else sections.push({ term, lines: [] });
  }
  return sections;
}

function readTermHeading(line) {
  if (!line.startsWith("**") || !line.endsWith("**:")) return null;
  const inner = line.slice(2, -3).trim();
  return inner === "" || inner.includes("*") ? null : inner;
}

function toFileWord(phrase) {
  return phrase
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((piece) => piece !== "")
    .join("-");
}
