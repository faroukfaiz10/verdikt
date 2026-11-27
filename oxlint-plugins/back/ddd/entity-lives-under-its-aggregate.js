import { locateModuleFile, parseBlockFileName } from "./block-file-names.js";
import { folderHoldsFileEnding, folderOf } from "./folder-listing.js";

export const entityLivesUnderItsAggregate = {
  id: "entity-lives-under-its-aggregate",
  meta: {
    type: "problem",
    docs: {
      description:
        "Ask every entity file to sit in a child folder of a folder that holds an aggregate.",
    },
    schema: [],
  },
  create(context) {
    const place = locateModuleFile(context.filename);
    if (
      !place.insideDomain ||
      parseBlockFileName(place.fileName)?.kind !== "entity"
    )
      return {};
    return {
      Program(program) {
        if (
          folderHoldsFileEnding(
            folderOf(folderOf(context.filename)),
            ".aggregate.ts",
          )
        )
          return;
        context.report({
          node: program,
          message: explainRootlessEntity(place),
        });
      },
    };
  },
};

function explainRootlessEntity({ fileName, grandparentName }) {
  return (
    `${fileName} expects its aggregate root one folder up, in "${grandparentName}", but no .aggregate.ts file is there, and an entity that belongs to no root is a root itself. ` +
    "Either nest it as domain/<root>/<child>/<child>.entity.ts next to domain/<root>/<root>.aggregate.ts, or turn it into a .aggregate.ts file with an ...Aggregate class."
  );
}
