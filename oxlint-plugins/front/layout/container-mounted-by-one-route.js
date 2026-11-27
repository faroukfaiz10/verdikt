import { existsSync, readdirSync, readFileSync } from "node:fs";

import { segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath } from "./linted-file.js";

const containerSuffix = ".container.tsx";
const testFileEndings = [".spec.ts", ".spec.tsx", ".test.ts", ".test.tsx"];

export const containerMountedByOneRoute = {
  id: "container-mounted-by-one-route",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require each feature-root container to be mounted by exactly one route or app entry file.",
    },
    schema: [],
  },
  create(context) {
    return reportOnWholeFile(
      context,
      explainMountCount(readLintedPath(context)),
    );
  },
};

function explainMountCount(path) {
  const container = locateRootContainer(path);
  if (container === null) return null;
  const mountingRoutes = listMountingRoutes(container);
  if (mountingRoutes.length === 1) return null;
  const label = `\`${container.target}.tsx\``;
  if (mountingRoutes.length === 0) {
    return `No route or entry file imports ${label}, even though this container is a slice entry point. A container only another container renders stays buried in its parent. Import it from the route showing it, or demote it to an ordinary component inside the feature, beside the container drawing it.`;
  }
  return `${label} is imported as an entry by ${mountingRoutes.length} routes: ${mountingRoutes.join(", ")}. Each feature-root container serves a single route; split it so every route owns its container, and lift the shared parts into \`~/lib\`, \`~/hooks\`, \`~/components\` or \`~/api\`.`;
}

function locateRootContainer(path) {
  const [src, features, feature, file] = segments(path).slice(-4);
  if (src !== "src" || features !== "features") return null;
  if (!file.endsWith(containerSuffix) || file.length === containerSuffix.length)
    return null;
  const tail = `/features/${feature}/${file}`;
  if (!path.endsWith(tail)) return null;
  const stem = file.slice(0, -containerSuffix.length);
  return {
    sourceRoot: path.slice(0, -tail.length),
    target: `features/${feature}/${stem}.container`,
  };
}

function listMountingRoutes({ sourceRoot, target }) {
  const accepted = new Set(
    ["~/", "./"].flatMap((prefix) => [
      `${prefix}${target}`,
      `${prefix}${target}.tsx`,
    ]),
  );
  return gatherRouteFiles(sourceRoot)
    .filter((relative) =>
      extractQuotedSpecifiers(
        readTextOrEmpty(`${sourceRoot}/${relative}`),
      ).some((specifier) => accepted.has(specifier)),
    )
    .toSorted();
}

function gatherRouteFiles(sourceRoot) {
  const gathered = ["main.tsx", "widget-app.tsx"].filter((name) =>
    existsSync(`${sourceRoot}/${name}`),
  );
  const queue = ["routes"];
  while (queue.length > 0) {
    const folder = queue.shift();
    for (const entry of readFolderOrNothing(`${sourceRoot}/${folder}`)) {
      const relative = `${folder}/${entry.name}`;
      if (entry.isDirectory()) queue.push(relative);
      else if (isRouteScript(entry.name)) gathered.push(relative);
    }
  }
  return gathered;
}

function readFolderOrNothing(folder) {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

function readTextOrEmpty(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function isRouteScript(fileName) {
  if (testFileEndings.some((ending) => fileName.endsWith(ending))) return false;
  return fileName.endsWith(".ts") || fileName.endsWith(".tsx");
}

function extractQuotedSpecifiers(text) {
  const found = [];
  for (const keyword of ["from", "import"]) {
    for (
      let at = text.indexOf(keyword);
      at !== -1;
      at = text.indexOf(keyword, at + 1)
    ) {
      if (isWordCharacter(text[at - 1])) continue;
      const quoted = readQuotedTextAfter(text, at + keyword.length);
      if (quoted !== null) found.push(quoted);
    }
  }
  return found;
}

function readQuotedTextAfter(text, start) {
  let cursor = skipBlanks(text, start);
  if (text[cursor] === "(") cursor = skipBlanks(text, cursor + 1);
  const quote = text[cursor];
  if (quote !== '"' && quote !== "'") return null;
  for (let end = cursor + 1; end < text.length; end += 1) {
    const character = text[end];
    if (character === quote) return text.slice(cursor + 1, end);
    if (character === '"' || character === "'" || character === "\n")
      return null;
  }
  return null;
}

function skipBlanks(text, start) {
  let cursor = start;
  while (cursor < text.length && text[cursor].trim() === "") cursor += 1;
  return cursor;
}

function isWordCharacter(character) {
  if (character === undefined) return false;
  return (
    (character >= "a" && character <= "z") ||
    (character >= "A" && character <= "Z") ||
    (character >= "0" && character <= "9") ||
    character === "_"
  );
}
