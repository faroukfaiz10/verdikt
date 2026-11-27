import { moduleSourceVisitors } from "../../kit/module-sources.js";
import { locateInCore, moduleOfSource } from "../persistence/core-source.js";

const VALUE_OBJECT_FILE = /\.vo(?:\.ts)?$/;

export const sharedValueObjectLivesInLibs = {
  id: "shared-value-object-lives-in-libs",
  meta: {
    type: "problem",
    docs: {
      description:
        "Move a value object that a second module imports into packages/core/src/libs/value-objects/, so no module reaches into another one's domain.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCore(context.filename);
    if (place === null || place.moduleName === null) return {};
    return moduleSourceVisitors((node, source) => {
      if (!VALUE_OBJECT_FILE.test(source)) return;
      const target = moduleOfSource(source, context.filename, place);
      if (target === null || target.moduleName === place.moduleName) return;
      const fileName = target.rest.at(-1).replace(/\.ts$/, "");
      context.report({
        node,
        message: `\`${fileName}\` is a value object of the \`${target.moduleName}\` module, and \`${place.moduleName}\` imports it, so two modules now share it. A value object two modules use lives in \`packages/core/src/libs/value-objects/${fileName}.ts\`, which both import, so neither module reaches into the other's domain. Move it there and point both modules at the new path.`,
      });
    });
  },
};
