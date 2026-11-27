import { moduleSourceVisitors } from "../../kit/module-sources.js";
import {
  bridgeModule,
  hostProtocolModule,
  locateInDesktopSource,
  ptyProcessProtocolModule,
  resolveRelativeImport,
} from "./desktop-file.js";

const remote = /^(@electron\/remote|electron\/remote)(\/|$)/;
const serverSide = /^@repo\/(core|db)(\/|$)/;
const hostProtocols = new Set([hostProtocolModule, ptyProcessProtocolModule]);
const preloadAllowed = new Set(["electron", bridgeModule]);
const bundledSides = new Set(["main", "preload"]);

export const importsStayInBounds = {
  id: "imports-stay-in-bounds",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep apps/desktop/src imports inside the desktop's boundaries: no @electron/remote, no @repo/core or @repo/db, only the host protocol and the Electron bridge from the host and the SDK, main and preload apart, and the preload on electron and the bridge alone.",
    },
    schema: [],
    messages: {
      remote:
        "`{{source}}` lets a renderer call main-process objects synchronously, which turns every renderer bug into a main-process one and undoes the sandbox. Send a message on a channel from `@repo/sdk/electron-bridge` to a `*-broker.ts` instead.",
      serverSide:
        "The desktop never imports `{{source}}`, not even a type: core and the database run inside the host's `utilityProcess`, and the main process only supervises it and passes it ports. Ask the host through the oRPC contract of `@repo/sdk`, or move the shared constant to `@repo/host/host-protocol`.",
      host: "From `@repo/host` the desktop imports only `@repo/host/host-protocol` and `@repo/host/pty-process-protocol`, the messages and env names main shares with the host and the pty process: the rest is the host's Nest application, which runs in its own process. `{{source}}` belongs there; expose what main needs through `host-protocol.ts`.",
      sdk: "From `@repo/sdk` the desktop imports only `@repo/sdk/electron-bridge`, the channel names and the shape of the preload's global: the oRPC client and contract are for the page. Import `{{source}}` from `apps/web`, or add what main or preload needs to `electron-bridge.ts`.",
      crossSide:
        "`src/{{from}}` imports `{{source}}` from `src/{{to}}`: main and preload are bundled separately and run in different processes, so the import either drags one into the other's bundle or fails at runtime. Put what both need in `@repo/sdk/electron-bridge`.",
      preload:
        "The preload imports only `electron` and `@repo/sdk/electron-bridge`: it runs in every page with more rights than the page, so each dependency it takes is code an attacker can reach. `{{source}}` does not belong here; do the work in the main process and relay its answer.",
    },
  },
  create(context) {
    const place = locateInDesktopSource(context.filename);
    if (place === null) return {};
    return moduleSourceVisitors((node, source) => {
      const problem = judgeSource(context.filename, place, source);
      if (problem !== null)
        context.report({
          node,
          messageId: problem.messageId,
          data: { source, ...problem.data },
        });
    });
  },
};

function judgeSource(filename, place, source) {
  const strictPreload = place.side === "preload" && !place.spec;
  if (remote.test(source)) return { messageId: "remote", data: {} };
  if (serverSide.test(source)) return { messageId: "serverSide", data: {} };
  if (source === "@repo/host" || source.startsWith("@repo/host/")) {
    if (!hostProtocols.has(source)) return { messageId: "host", data: {} };
    return strictPreload ? { messageId: "preload", data: {} } : null;
  }
  if (source === "@repo/sdk" || source.startsWith("@repo/sdk/"))
    return source === bridgeModule ? null : { messageId: "sdk", data: {} };
  const target = resolveRelativeImport(filename, source);
  const targetSide = target?.side ?? null;
  if (crossesSides(place.side, targetSide))
    return {
      messageId: "crossSide",
      data: { from: place.side, to: targetSide },
    };
  if (strictPreload && target === null && !preloadAllowed.has(source))
    return { messageId: "preload", data: {} };
  return null;
}

function crossesSides(from, to) {
  return from !== to && bundledSides.has(from) && bundledSides.has(to);
}
