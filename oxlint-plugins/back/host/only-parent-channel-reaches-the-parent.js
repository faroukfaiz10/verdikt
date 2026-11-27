import { readStaticKey, readStringLiteral } from "../../kit/ast.js";
import {
  isHostFile,
  isProcess,
  locateInHostSource,
  readProcessListener,
} from "./host-file.js";

const parentProperties = new Set([
  "parentPort",
  "send",
  "channel",
  "connected",
  "disconnect",
]);
const parentEvents = new Set(["message", "disconnect"]);
const channelFile = "transport/parent-channel.ts";

export const onlyParentChannelReachesTheParent = {
  id: "only-parent-channel-reaches-the-parent",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only packages/host/src/transport/parent-channel.ts to touch process.parentPort, process.send, process messages or the parent's disconnect.",
    },
    schema: [],
    messages: {
      parentLink:
        "Only `transport/parent-channel.ts` talks to the parent process, so the Electron and Node IPC transports stay behind one `ParentChannel` the rest of the host can fake. Use `createParentChannel()` instead of `{{what}}`.",
    },
  },
  create(context) {
    if (locateInHostSource(context.filename) === null) return {};
    if (isHostFile(context.filename, channelFile)) return {};
    const report = (node, what) =>
      context.report({ node, messageId: "parentLink", data: { what } });
    return {
      MemberExpression(node) {
        if (!isProcess(node.object)) return;
        const key = readStaticKey(node);
        if (key !== null && parentProperties.has(key))
          report(node, `process.${key}`);
      },
      CallExpression(node) {
        const event = readProcessListener(node);
        if (event !== null && parentEvents.has(event)) {
          report(node, `process.on("${event}")`);
          return;
        }
        const { callee } = node;
        if (
          callee.type === "MemberExpression" &&
          callee.object.type === "Identifier" &&
          callee.object.name === "Reflect" &&
          readStaticKey(callee) === "get" &&
          isProcess(node.arguments[0])
        ) {
          const key = readStringLiteral(node.arguments[1]);
          if (key === null || parentProperties.has(key))
            report(
              node,
              `Reflect.get(process, ${key === null ? "…" : `"${key}"`})`,
            );
        }
      },
    };
  },
};
