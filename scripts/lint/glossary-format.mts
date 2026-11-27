import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, posix } from "node:path";

import {
  compareDependencies,
  edgesInCode,
  isModuleCode,
  type MapRelationship,
  moduleOfGlossaryLink,
} from "./module-dependencies.mts";

const NAME = "glossary-format";
const MAP = "GLOSSARY-MAP.md";
const FORMAT_DOC = "docs/agents/domain.md";
const MAX_SENTENCES = 2;

const LINKED_CONTEXT = /^- \[([^\]]+)\]\(([^)]+)\):[ \t]*\S/;
const RELATIONSHIP = /^- \*\*([^*]+?)[ \t]*[→↔][ \t]*([^*]+?)\*\*:[ \t]*\S/;
const TERM = /^\*\*([^*]+)\*\*:(.*)$/;
const AVOID = /^_Avoid_:[ \t]*\S/;
const SENTENCE_END = /[.!?][)"']?(?=\s*$|\s+[A-Z0-9*`(_])/g;

type Problem = { file: string; line: number; reason: string };

const isBlank = (line: string | undefined): boolean => line?.trim() === "";

function trackedFiles(): string[] {
  return execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => path !== "" && existsSync(path));
}

function trackedGlossaries(files: string[]): string[] {
  return files.filter((path) => basename(path) === "GLOSSARY.md").toSorted();
}

function moduleCode(files: string[]): { path: string; source: string }[] {
  return files
    .filter((path) => isModuleCode(path) && existsSync(path))
    .map((path) => ({ path, source: readFileSync(path, "utf8") }));
}

function checkMap(glossaries: string[], files: string[]): Problem[] {
  if (!existsSync(MAP)) {
    if (glossaries.length === 0) return [];
    return [
      {
        file: MAP,
        line: 0,
        reason:
          "missing; a repo with several contexts lists them in GLOSSARY-MAP.md",
      },
    ];
  }
  const problems: Problem[] = [];
  const report = (line: number, reason: string) =>
    problems.push({ file: MAP, line, reason });
  const tracked = new Set(glossaries);
  const listed = new Set<string>();
  const linked = new Set<string>();
  const folderOfName = new Map<string, string>();
  const relationships: MapRelationship[] = [];
  let relationshipsLine = 0;
  let section: string | undefined;
  readFileSync(MAP, "utf8")
    .split("\n")
    .forEach((line, index) => {
      const number = index + 1;
      if (index === 0 && line !== "# Glossary Map")
        report(number, 'first line must be "# Glossary Map"');
      if (line.startsWith("## ")) {
        section = line.slice(3).trim();
        if (section === "Relationships") relationshipsLine = number;
        if (section !== "Contexts" && section !== "Relationships") {
          report(
            number,
            `section "${section}" is not allowed; use only "## Contexts" and "## Relationships"`,
          );
        }
        return;
      }
      if (!line.startsWith("- ")) return;
      if (section === "Contexts") {
        const link = LINKED_CONTEXT.exec(line);
        if (link) {
          const [, name = "", path = ""] = link;
          listed.add(name);
          const folder = moduleOfGlossaryLink(path);
          if (folder !== null) folderOfName.set(name, folder);
          const target = posix.normalize(posix.join(posix.dirname(MAP), path));
          if (tracked.has(target)) linked.add(target);
          else
            report(
              number,
              `link ${path} does not lead to a tracked GLOSSARY.md`,
            );
        } else {
          report(
            number,
            "context bullet must read `- [Name](path/GLOSSARY.md): clause`",
          );
        }
      } else if (section === "Relationships") {
        const relation = RELATIONSHIP.exec(line);
        if (!relation) {
          report(
            number,
            "relationship bullet must read `- **A → B**: clause` or `- **A ↔ B**: clause`",
          );
          return;
        }
        const [, from = "", to = ""] = relation;
        for (const name of [from, to]) {
          if (!listed.has(name))
            report(number, `"${name}" is not listed under ## Contexts above`);
        }
        relationships.push({
          line: number,
          from,
          to,
          both: line.slice(0, line.indexOf("**:")).includes("↔"),
        });
      }
    });
  for (const { line, reason } of compareDependencies({
    code: edgesInCode(moduleCode(files)),
    relationships,
    folderOfName,
    relationshipsLine,
  }))
    report(line, reason);
  for (const glossary of glossaries) {
    if (!linked.has(glossary)) {
      problems.push({
        file: glossary,
        line: 1,
        reason: `this glossary is not linked from ${MAP}`,
      });
    }
  }
  return problems;
}

const CONTEXT_KIND =
  /^- \[[^\]]+\]\(([^)]+)\):[ \t]*(business|technical);[ \t]*\S/;
const CAPABILITY = /^Capability: \S/;
const TODO = /\bTODO\b/;

function firstLineAfterTitle(file: string): { line: number; text: string } {
  const lines = readFileSync(file, "utf8").split("\n");
  const index = lines.findIndex((text, at) => at > 0 && text.trim() !== "");
  return index === -1
    ? { line: 1, text: "" }
    : { line: index + 1, text: lines[index] ?? "" };
}

function checkKindsAndTodos(glossaries: string[]): Problem[] {
  if (!existsSync(MAP)) return [];
  const problems: Problem[] = [];
  const tracked = new Set(glossaries);
  let section: string | undefined;
  readFileSync(MAP, "utf8")
    .split("\n")
    .forEach((line, index) => {
      if (line.startsWith("## ")) section = line.slice(3).trim();
      if (section !== "Contexts" || !LINKED_CONTEXT.test(line)) return;
      const kind = CONTEXT_KIND.exec(line);
      if (kind === null) {
        problems.push({
          file: MAP,
          line: index + 1,
          reason:
            "a context reads `- [Name](path/GLOSSARY.md): business; clause` or `: technical; clause`, so a reader knows whether it owns a domain concept or a capability",
        });
        return;
      }
      const [, path = "", moduleKind] = kind;
      const glossary = posix.normalize(posix.join(posix.dirname(MAP), path));
      if (moduleKind !== "technical" || !tracked.has(glossary)) return;
      const first = firstLineAfterTitle(glossary);
      if (!CAPABILITY.test(first.text)) {
        problems.push({
          file: glossary,
          line: first.line,
          reason:
            'a technical module\'s glossary opens with `Capability: <one sentence without "and">` under its title (ADR-0016)',
        });
      }
    });
  for (const file of [MAP, ...glossaries]) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => {
        if (TODO.test(line))
          problems.push({
            file,
            line: index + 1,
            reason: "a TODO is left: write the sentence it stands for",
          });
      });
  }
  return problems;
}

function sentenceCount(definition: string): number {
  return [...definition.replace(/`[^`]*`/g, "`code`").matchAll(SENTENCE_END)]
    .length;
}

type GlossaryState = {
  lines: string[];
  report: (line: number, reason: string) => void;
  termKeys: Map<string, string>;
  synonyms: Map<string, { term: string; line: number }>;
  language: number | null;
  termCount: number;
  fenced: boolean;
};

function checkSection(state: GlossaryState, line: string, index: number): void {
  const number = index + 1;
  if (line !== "## Language") {
    state.report(
      number,
      `section "${line.slice(3).trim()}" is not allowed; the only section is ## Language`,
    );
  } else if (state.language !== null) {
    state.report(
      number,
      `## Language already opened on line ${state.language}`,
    );
  } else {
    state.language = number;
    if (state.lines.slice(1, index).every((intro) => intro.trim() === "")) {
      state.report(
        2,
        "an intro paragraph must come between the title and ## Language",
      );
    }
  }
}

function checkSynonyms(
  state: GlossaryState,
  avoid: string,
  name: string,
  line: number,
): void {
  for (const synonym of avoid.slice(avoid.indexOf(":") + 1).split(",")) {
    const key = synonym.trim().toLowerCase();
    if (key === "") continue;
    const earlier = state.synonyms.get(key);
    if (earlier && earlier.term !== name)
      state.report(
        line,
        `"${synonym.trim()}" is already avoided in favour of "${earlier.term}" on line ${earlier.line}; one word cannot point to two terms`,
      );
    state.synonyms.set(key, { term: name, line });
  }
}

function checkEntry(state: GlossaryState, line: string, index: number): number {
  const { lines, report } = state;
  const number = index + 1;
  const term = TERM.exec(line);
  if (!term) {
    report(
      number,
      "line is not a `**Term**:` line, a `### ` group or blank; the definition goes on its own line under the term",
    );
    return 1;
  }
  state.termCount += 1;
  const [, name = "", rest = ""] = term;
  const termKey = name.trim().toLowerCase();
  if (state.termKeys.has(termKey))
    report(number, `"${name}" is already defined above`);
  state.termKeys.set(termKey, name);
  if (rest.trim() !== "")
    report(
      number,
      `the definition of "${name}" belongs on the next line, not after the colon`,
    );

  const definition = lines[index + 1];
  if (
    definition === undefined ||
    isBlank(definition) ||
    TERM.test(definition) ||
    definition.startsWith("_Avoid_:")
  ) {
    report(number + 1, `"${name}" has no one-line definition under it`);
    return 1;
  }
  const sentences = sentenceCount(definition);
  if (sentences > MAX_SENTENCES) {
    report(
      number + 1,
      `definition of "${name}" has ${sentences} sentences; ${MAX_SENTENCES} at most`,
    );
  }
  const avoid = lines[index + 2];
  if (avoid === undefined || !AVOID.test(avoid)) {
    const wrapped = AVOID.test(lines[index + 3] ?? "");
    report(
      number + 2,
      wrapped
        ? `definition of "${name}" runs over two lines; keep it on one`
        : `"${name}" needs an \`_Avoid_:\` line naming at least one synonym`,
    );
    return 2;
  }
  checkSynonyms(state, avoid, name, number + 2);
  const after = lines[index + 3];
  if (after !== undefined && !isBlank(after))
    report(number + 3, `a blank line must follow the entry of "${name}"`);
  return 3;
}

function checkLine(state: GlossaryState, index: number): number {
  const line = state.lines[index] ?? "";
  const number = index + 1;
  if (line.startsWith("```")) {
    state.report(number, "code blocks do not belong in a glossary");
    state.fenced = !state.fenced;
    return 1;
  }
  if (state.fenced) return 1;
  if (index === 0) {
    if (!/^# \S/.test(line))
      state.report(number, "first line must be the `# Context name` title");
    return 1;
  }
  if (line.startsWith("# ")) {
    state.report(number, "a glossary has a single `# ` title");
    return 1;
  }
  if (line.startsWith("## ")) {
    checkSection(state, line, index);
    return 1;
  }
  if (state.language === null || isBlank(line) || line.startsWith("### ")) {
    return 1;
  }
  return checkEntry(state, line, index);
}

function checkGlossary(file: string): Problem[] {
  const text = readFileSync(file, "utf8");
  const problems: Problem[] = [];
  const state: GlossaryState = {
    lines: text.split("\n"),
    report: (line, reason) => problems.push({ file, line, reason }),
    termKeys: new Map(),
    synonyms: new Map(),
    language: null,
    termCount: 0,
    fenced: false,
  };
  for (let index = 0; index < state.lines.length;) {
    index += checkLine(state, index);
  }

  for (const [key, { term, line }] of state.synonyms) {
    const clash = state.termKeys.get(key);
    if (clash !== undefined)
      state.report(
        line,
        `"${clash}" is defined as a term and listed as a synonym of "${term}"; a word has one meaning, so keep only one of the two`,
      );
  }
  if (state.language === null)
    state.report(state.lines.length, "the glossary has no ## Language section");
  if (state.termCount === 0)
    state.report(state.language ?? 0, "the glossary defines no term");
  return problems;
}

const files = trackedFiles();
const glossaries = trackedGlossaries(files);
const problems = [
  ...checkMap(glossaries, files),
  ...checkKindsAndTodos(glossaries),
  ...glossaries.flatMap(checkGlossary),
];

console.log(
  `${NAME}: ${glossaries.length} GLOSSARY.md file(s) and ${MAP} checked`,
);
for (const { file, line, reason } of problems)
  console.error(`${file}:${line}: ${reason}`);
if (problems.length > 0) {
  console.error(
    `\n${NAME}: ${problems.length} problem(s). Each entry is a **Term**: line, one line of one or two sentences saying what the term is, then an _Avoid_: line with its synonyms. The format is described in ${FORMAT_DOC}.`,
  );
  process.exitCode = 1;
}
