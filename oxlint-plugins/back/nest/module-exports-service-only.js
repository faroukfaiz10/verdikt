import { findNamedProperty } from "./provider-object.js";

export const moduleExportsServiceOnly = {
  id: "module-exports-service-only",
  meta: {
    type: "problem",
    docs: {
      description:
        "Limit what a NestJS module exports to its own service, middleware classes and modules it passes on.",
    },
    schema: [],
    messages: {
      foreignExport:
        "{{module}} puts {{name}} in its exports, yet that class is not the service this module owns. The public surface may hold {{allowed}}, any *Middleware class and any *Module it passes on. Exposing collaborators lets callers depend on the wiring inside; list {{name}} under providers alone and let the service offer what outsiders need.",
      unnamedExport:
        "{{module}} puts an entry in its exports that is not a plain class name. The public surface may hold {{allowed}}, any *Middleware class and any *Module it passes on. Exposing collaborators lets callers depend on the wiring inside; list them under providers alone and let the service offer what outsiders need.",
    },
  },
  create(context) {
    function auditExports(moduleName, exportsList) {
      const ownServices = listOwnServiceNames(moduleName);
      const allowed = ownServices.join(" or ");
      for (const entry of exportsList.elements) {
        if (!entry) continue;
        const exported = readExportedClass(entry);
        if (exported === undefined) {
          context.report({
            node: entry,
            messageId: "unnamedExport",
            data: { module: moduleName, allowed },
          });
          continue;
        }
        if (isPublicSurface(exported.name, ownServices)) continue;
        context.report({
          node: exported,
          messageId: "foreignExport",
          data: { module: moduleName, name: exported.name, allowed },
        });
      }
    }

    return {
      ClassDeclaration(node) {
        if (!node.id) return;
        for (const decorator of node.decorators ?? []) {
          const exportsList = findExportsList(readModuleMetadata(decorator));
          if (exportsList) auditExports(node.id.name, exportsList);
        }
      },
      ObjectExpression(node) {
        const moduleClass = findNamedProperty(node, "module")?.value;
        if (moduleClass?.type !== "Identifier") return;
        if (!moduleClass.name.endsWith("Module")) return;
        const exportsList = findExportsList(node);
        if (exportsList) auditExports(moduleClass.name, exportsList);
      },
    };
  },
};

function listOwnServiceNames(moduleName) {
  const stem = dropEnding(moduleName, "Module");
  const unprefixed = dropOpening(stem, "Core");
  const names = [`${stem}Service`];
  if (unprefixed !== stem && unprefixed !== "") {
    names.push(`${unprefixed}Service`);
  }
  return names;
}

function dropEnding(text, ending) {
  return text.endsWith(ending)
    ? text.slice(0, text.length - ending.length)
    : text;
}

function dropOpening(text, opening) {
  return text.startsWith(opening) ? text.slice(opening.length) : text;
}

function isPublicSurface(name, ownServices) {
  if (ownServices.includes(name)) return true;
  return ["Module", "Middleware"].some((ending) => name.endsWith(ending));
}

function readModuleMetadata(decorator) {
  const call = decorator.expression;
  if (call?.type !== "CallExpression") return undefined;
  const { callee } = call;
  if (callee.type !== "Identifier" || callee.name !== "Module")
    return undefined;
  const metadata = call.arguments[0];
  return metadata?.type === "ObjectExpression" ? metadata : undefined;
}

function findExportsList(metadata) {
  if (!metadata) return undefined;
  const property = metadata.properties.find(isPlainExportsKey);
  return property?.value.type === "ArrayExpression"
    ? property.value
    : undefined;
}

function isPlainExportsKey(property) {
  if (property.type !== "Property") return false;
  if (property.computed || property.shorthand) return false;
  return property.key.type === "Identifier" && property.key.name === "exports";
}

function readExportedClass(entry) {
  if (entry.type === "Identifier") return entry;
  return readForwardRefTarget(entry);
}

function readForwardRefTarget(entry) {
  if (entry.type !== "CallExpression" || entry.arguments.length !== 1) {
    return undefined;
  }
  const { callee } = entry;
  if (callee.type !== "Identifier" || callee.name !== "forwardRef") {
    return undefined;
  }
  const thunk = entry.arguments[0];
  if (thunk.type !== "ArrowFunctionExpression" || !thunk.expression) {
    return undefined;
  }
  return thunk.body.type === "Identifier" ? thunk.body : undefined;
}
