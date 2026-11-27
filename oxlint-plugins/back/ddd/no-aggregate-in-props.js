import { radicalOfImport } from "./block-file-names.js";
import { anchorBlockFile } from "./folder-listing.js";
import {
  collectFieldTypeNames,
  collectPropsDeclarations,
  mapImportedNamesToSources,
} from "./type-shapes.js";

export const noAggregateInProps = {
  id: "no-aggregate-in-props",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep other aggregates out of an aggregate's props, which should point at them by id.",
    },
    schema: [],
  },
  create(context) {
    const anchor = anchorBlockFile(context.filename, "aggregate");
    if (anchor === null) return {};
    const { radical } = anchor;
    return {
      Program(program) {
        const sourceByName = mapImportedNamesToSources(program);
        for (const declaration of collectPropsDeclarations(program)) {
          for (const name of collectFieldTypeNames(declaration)) {
            if (!holdsForeignAggregate(sourceByName.get(name), radical))
              continue;
            context.report({
              node: declaration,
              message: explainEmbeddedAggregate(
                declaration.id.name,
                name,
                radical,
              ),
            });
          }
        }
      },
    };
  },
};

function holdsForeignAggregate(source, radical) {
  return (
    source?.endsWith(".aggregate") === true &&
    radicalOfImport(source, ".aggregate") !== radical
  );
}

function explainEmbeddedAggregate(propsName, aggregateName, radical) {
  return (
    `${propsName} embeds ${aggregateName}, so the ${radical} aggregate would carry a second root inside it and persisting one would persist the other too. ` +
    "Aggregates link to each other by identity: store that root's AggregateID and have the application layer fetch it when needed."
  );
}
