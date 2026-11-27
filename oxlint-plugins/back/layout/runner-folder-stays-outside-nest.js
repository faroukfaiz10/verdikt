import { moduleSourceVisitors } from "../../kit/module-sources.js";
import { isRunnerFolder, locateInCoreModule } from "./core-module.js";

const heavyRuntime = /^(@nestjs\/[^/]+|koffi)(\/|$)/;

export const runnerFolderStaysOutsideNest = {
  id: "runner-folder-stays-outside-nest",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep Nest and koffi out of a core module's runner folder, which runs in a small process of its own.",
    },
    schema: [],
    messages: {
      heavyRuntime:
        "`{{folder}}` runs in a process of its own, without Nest, and must stay small enough to outlive every crash of the host, so it never loads `{{source}}`. Pass what it needs in from its `*.runner.ts`, and keep Nest and native bindings in the module's Nest side.",
    },
  },
  create(context) {
    const place = locateInCoreModule(context.filename);
    if (place === null || !isRunnerFolder(place.directory, place.folder))
      return {};
    const folder = `${place.moduleName}/${place.folder}/`;
    return moduleSourceVisitors((node, source) => {
      if (heavyRuntime.test(source))
        context.report({
          node,
          messageId: "heavyRuntime",
          data: { folder, source },
        });
    });
  },
};
