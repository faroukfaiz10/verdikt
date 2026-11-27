import {
  classifyModule,
  listInBackticks,
  locateInCoreModule,
  portlessModules,
  reportWholeFile,
} from "./core-module.js";

export const moduleHasACategory = {
  id: "module-has-a-category",
  meta: {
    type: "problem",
    docs: {
      description:
        "Make every core module show on disk whether it is a business module or a technical one.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    if (place === null || !place.isModuleFile) return {};
    const category = classifyModule(place.directory, place.moduleName);
    return reportWholeFile(
      context,
      describeCategoryProblem(place.moduleName, category),
    );
  },
};

function describeCategoryProblem(moduleName, category) {
  if (category.kind === "unclassified")
    return describeMissingCategory(moduleName);
  if (category.kind === "outgrown") {
    return describeOutgrownExemption(moduleName, category.evidence);
  }
  return null;
}

function describeMissingCategory(moduleName) {
  return `Nothing on disk tells which kind of core module \`${moduleName}\` is. A business module keeps a \`domain/\` or a \`database/\` of its own; a technical one offers one capability through \`adapters/<capability>/<capability>.port.ts\`; this one has neither. Such a module is usually leftover code, or app code parked in the wrong package. Lay it out as one of the two kinds, or remove it from \`packages/core\`. Only these modules may go without a port: ${listInBackticks(portlessModules)}.`;
}

function describeOutgrownExemption(moduleName, evidence) {
  const found = evidence.map((path) => `\`${path}\``).join(" and ");
  return `\`${moduleName}\` sits among the core modules excused from owning a port, yet it now holds ${found}. That excuse lapses once a module picks up a category: strike \`${moduleName}\` from the excused list, or relocate the code.`;
}
