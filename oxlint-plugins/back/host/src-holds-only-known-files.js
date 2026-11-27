import { isSpecFile, locateInHostSource } from "./host-file.js";

const rootFiles = new Set([
  "entry.ts",
  "compile-cache.ts",
  "main.ts",
  "host.module.ts",
  "host-protocol.ts",
  "watchdog.ts",
  "pty-process.ts",
  "pty-process-protocol.ts",
  "test-agents.ts",
]);
const folderSuffixes = new Map([
  ["rpc", [".router.ts", ".server.ts"]],
  ["rpc/mappers", [".mapper.ts"]],
  ["transport", ["-channel.ts"]],
]);

export const srcHoldsOnlyKnownFiles = {
  id: "src-holds-only-known-files",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict packages/host/src to its entry, its compile cache report, bootstrap, composition root, protocols, watchdog, pty process and test agents files, the rpc/, rpc/mappers/ and transport/ folders, and specs.",
    },
    schema: [],
  },
  create(context) {
    const message = describeUnknownFile(locateInHostSource(context.filename));
    if (message === null) return {};
    return {
      Program(program) {
        context.report({ node: program, message });
      },
    };
  },
};

function describeUnknownFile(place) {
  if (place === null || isSpecFile(place.fileName)) return null;
  const { folders, fileName, path } = place;
  if (folders.length === 0) {
    if (rootFiles.has(fileName)) return null;
    return `\`${path}\` is not a file the root of \`packages/host/src\` accepts: only ${[...rootFiles].map((file) => `\`${file}\``).join(", ")} and specs, because the host is a thin shell whose every root file has one fixed job. Move it into \`rpc/\`, \`rpc/mappers/\` or \`transport/\`, into a core module, or add its slot to this rule on purpose.`;
  }
  if (!folderSuffixes.has(folders[0])) {
    return `\`${path}\` sits in \`${folders[0]}/\`, a folder \`packages/host/src\` does not have: the host holds only \`rpc/\`, \`rpc/mappers/\` and \`transport/\`, so a new folder is a design change made by editing this rule on purpose. Move the file into one of them or into a core module.`;
  }
  const folder = folders.join("/");
  const suffixes = folderSuffixes.get(folder);
  if (suffixes === undefined) {
    return `\`${path}\` sits in a subfolder of \`${folders[0]}/\`, which stays flat so the whole host reads at a glance; only \`rpc/mappers/\` holds the mappers from core results to the contract. Move it up to \`${folders[0]}/\`.`;
  }
  if (
    suffixes.some(
      (suffix) => fileName.endsWith(suffix) && fileName.length > suffix.length,
    )
  )
    return null;
  return `\`${path}\` does not end in ${suffixes.map((suffix) => `\`${suffix}\``).join(" or ")}, the only kinds of file \`${folder}/\` holds, so its role reads from its name. Rename it, or move it where its role belongs.`;
}
