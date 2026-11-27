import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { locateCoreHandler, readHandlerDecorator } from "./cqrs-file.js";

export const handlerIsAProvider = {
  id: "handler-is-a-provider",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every query and command handler of a core module to be imported by <module>.module.ts and listed in its providers.",
    },
    schema: [],
    messages: {
      notImported:
        "`{{module}}.module.ts` does not import `{{name}}`, so Nest never instantiates it and the bus throws on its message at run time. Import it from `{{specifier}}` and add it to the module's `providers`.",
      notProvided:
        "`{{module}}.module.ts` imports `{{name}}` but does not list it in `providers`, so Nest never instantiates it and the bus throws on its message at run time. Add it to `providers`.",
    },
  },
  create(context) {
    const place = locateCoreHandler(context.filename);
    if (place === null) return {};
    return {
      ClassDeclaration(node) {
        if (node.id === null || readHandlerDecorator(node) === null) return;
        const messageId = findGap(place, node.id.name);
        if (messageId === null) return;
        context.report({
          node: node.id,
          messageId,
          data: {
            name: node.id.name,
            module: place.moduleName,
            specifier: place.specifier,
          },
        });
      },
    };
  },
};

function findGap(place, name) {
  const moduleFile = join(
    "/",
    ...place.moduleDirectory,
    `${place.moduleName}.module.ts`,
  );
  const text = existsSync(moduleFile) ? readFileSync(moduleFile, "utf8") : "";
  const imports = new RegExp(
    `import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*["']${escape(place.specifier)}["']`,
  );
  if (!imports.test(text)) return "notImported";
  return providerLists(text).some((list) =>
    new RegExp(`\\b${name}\\b`).test(list),
  )
    ? null
    : "notProvided";
}

function providerLists(text) {
  const lists = [];
  for (const match of text.matchAll(/\bproviders\s*:\s*\[/g)) {
    let depth = 0;
    const start = match.index + match[0].length - 1;
    for (let index = start; index < text.length; index += 1) {
      const char = text[index];
      if (char === "[") depth += 1;
      else if (char === "]") depth -= 1;
      if (depth === 0) {
        lists.push(text.slice(start, index + 1));
        break;
      }
    }
  }
  return lists;
}

function escape(text) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
