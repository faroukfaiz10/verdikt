import { existsSync } from "node:fs";
import { posix, relative, resolve } from "node:path";

import ts from "@typescript/typescript6";

import {
  coverageProblems,
  lintTargets,
  SOURCE,
  trackedFiles,
  TYPECHECK_SCRIPTS,
  tscProjects,
  withDeclarations,
  workspaceScripts,
} from "./lint-targets.mts";

const NAME = "coverage";
const GENERATED = /\.gen\.[cm]?[jt]sx?$/;

function typedFiles(project: string): string[] {
  const parsed = ts.getParsedCommandLineOfConfigFile(
    resolve(project),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(
          `${project}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")}`,
        );
      },
    },
  );
  if (parsed === undefined) throw new Error(`${project} could not be read.`);
  const checksJs = parsed.options.checkJs === true;
  return parsed.fileNames
    .filter((file) => checksJs || !/\.[cm]?jsx?$/.test(file))
    .map((file) => relative(process.cwd(), file).split("\\").join(posix.sep));
}

function run(): void {
  const packages = workspaceScripts();
  const runs = lintTargets(packages);
  const projects = packages.flatMap(({ folder, scripts }) =>
    Object.entries(scripts)
      .filter(([name]) => TYPECHECK_SCRIPTS.has(name))
      .flatMap(([, command]) => tscProjects(folder, command)),
  );
  const files = trackedFiles().filter((file) => SOURCE.test(file));
  const generated = new Set(files.filter((file) => GENERATED.test(file)));
  const typed = withDeclarations(new Set(projects.flatMap(typedFiles)), files);
  const problems = coverageProblems({
    files,
    runs,
    typed,
    generated,
    existing: existsSync,
  });
  console.log(
    `${NAME}: ${files.length} source file(s), ${runs.length} oxlint run(s), ${projects.length} tsconfig(s); left out of lint as generated: ${[...generated].join(", ")}`,
  );
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(
      `\n${NAME}: ${problems.length} problem(s). Every source file is linted by the lint script of its package (or lint:root) and typechecked by a tsconfig its typecheck script runs (or typecheck:root). Widen the paths of the script or the include of the tsconfig, see docs/agents/lint.md.`,
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) run();
