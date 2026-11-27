import {
  locateModuleFile,
  radicalOfImport,
  toPascalCase,
} from "./block-file-names.js";

const repositoryEndings = [".repository.ts", ".repository.port.ts"];

export const repositoryPersistsAnAggregate = {
  id: "repository-persists-an-aggregate",
  meta: {
    type: "problem",
    docs: {
      description:
        "Stop repositories and their ports from importing entity modules, because what a repository stores is a root.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const persisted = program.body.reduce(
          (found, statement) =>
            statement.type === "ImportDeclaration" &&
            statement.source.value.endsWith(".entity")
              ? [...found, statement]
              : found,
          [],
        );
        if (persisted.length === 0 || !isRepositoryFile(context.filename))
          return;
        persisted.forEach((statement) =>
          context.report({
            node: statement,
            message: explainPersistedEntity(
              radicalOfImport(statement.source.value, ".entity"),
            ),
          }),
        );
      },
    };
  },
};

function isRepositoryFile(filename) {
  const place = locateModuleFile(filename);
  return (
    place.insideModules &&
    repositoryEndings.some((ending) => place.fileName.endsWith(ending))
  );
}

function explainPersistedEntity(radical) {
  const pascal = toPascalCase(radical);
  return (
    `${pascal} is loaded and saved by a repository directly, which makes it a root and not a child entity. ` +
    `Turn the file ${radical}.entity.ts into ${radical}.aggregate.ts, plus the class ${pascal}Entity into ${pascal}Aggregate. ` +
    "A child stays under a root only when the root protects an invariant about it, there is a fixed upper bound on how many exist, and every change goes through the root."
  );
}
