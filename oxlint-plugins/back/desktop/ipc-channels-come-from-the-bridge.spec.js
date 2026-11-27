import { suite } from "../../kit/cases.js";
import { inMain, inPreload } from "./desktop-sandbox.js";
import { ipcChannelsComeFromTheBridge as rule } from "./ipc-channels-come-from-the-bridge.js";

const channel = (call) =>
  new RegExp(
    `^The channel of \`${call.replaceAll(".", "\\.")}\` must be a constant imported from`,
  );
const literal = (call) =>
  new RegExp(`^\`${call.replaceAll(".", "\\.")}\` sends a string literal`);

const bridge = `import { HOST_PORT_MESSAGE, HOST_PORT_REQUEST } from "@repo/sdk/electron-bridge";\n`;
const bridgeNamespace = `import * as channels from "@repo/sdk/electron-bridge";\n`;

suite(rule, {
  accepts: [
    {
      title: "the broker listening and posting on bridge constants",
      file: inMain("host-port-broker.ts"),
      source: `${bridge}import { ipcMain } from "electron";\nipcMain.on(HOST_PORT_REQUEST, onRequest);\ncontents.postMessage(HOST_PORT_MESSAGE, null, [port]);`,
    },
    {
      title: "the preload sending, listening and relaying on bridge constants",
      file: inPreload("preload.ts"),
      source: `${bridgeNamespace}import { ipcRenderer } from "electron";\nipcRenderer.send(channels.HOST_PORT_REQUEST);\nipcRenderer.on(channels.HOST_PORT_MESSAGE, relay);\nwindow.postMessage({ type: channels.HOST_PORT_MESSAGE }, "*", ports);`,
    },
    {
      title: "the supervisor posting host protocol messages to the host",
      file: inMain("host-supervisor.ts"),
      source: `import { HOST_CONNECT } from "@repo/host/host-protocol";\nchild.postMessage({ type: HOST_CONNECT }, [port]);\nchild.postMessage(message);`,
    },
    {
      title: "removeAllListeners without a channel and sends that are not IPC",
      file: inMain("main.ts"),
      source: `import { ipcMain } from "electron";\nipcMain.removeAllListeners();\nsocket.send("ping");\nprocess.send("ready");`,
    },
    {
      title: "a spec sending an unknown channel to check it is refused",
      file: inMain("host-port-broker.spec.ts"),
      source: `import { ipcMain } from "electron";\nipcMain.emit("verdikt:unknown");\nipcMain.on("verdikt:unknown", listener);`,
    },
  ],
  rejects: [
    {
      title: "main handling literal channels",
      file: inMain("host-port-broker.ts"),
      source: `import { ipcMain } from "electron";\nipcMain.on("verdikt:host-port-request", onRequest);\nipcMain.handle(\`verdikt:\${name}\`, read);\nipcMain.once(LOCAL_CHANNEL, read);`,
      problems: [
        { says: channel("ipcMain.on"), line: 2, column: 12 },
        { says: channel("ipcMain.handle"), line: 3 },
        { says: channel("ipcMain.once"), line: 4 },
      ],
    },
    {
      title: "the preload invoking and listening on literals",
      file: inPreload("preload.ts"),
      source: `import { ipcRenderer as ipc } from "electron";\nipc.send("verdikt:host-port-request");\nawait ipc.invoke("settings:read");\nipc.once("verdikt:host-port", relay);\nipc.on(channel, relay);`,
      problems: [
        { says: channel("ipc.send"), line: 2 },
        { says: channel("ipc.invoke"), line: 3 },
        { says: channel("ipc.once"), line: 4 },
        { says: channel("ipc.on"), line: 5 },
      ],
    },
    {
      title: "web contents sending and posting on literals or local names",
      file: inMain("host-port-broker.ts"),
      source: `contents.postMessage("verdikt:host-port", null, [port]);\nwindow.webContents.send("verdikt:ready");\nevent.sender.send(CHANNEL);\nmainContents.postMessage(CHANNEL, null);`,
      problems: [
        { says: literal("contents.postMessage"), line: 1 },
        { says: channel("window.webContents.send"), line: 2 },
        { says: channel("event.sender.send"), line: 3 },
        { says: channel("mainContents.postMessage"), line: 4 },
      ],
    },
    {
      title: "posted message types written as literals",
      file: inPreload("preload.ts"),
      source: `window.postMessage({ type: "verdikt:host-port" }, "*", ports);\nchild.postMessage({ type: \`host:\${kind}\` }, []);\nwindow.postMessage("ready", "*");`,
      problems: [
        { says: literal("window.postMessage"), line: 1 },
        { says: literal("child.postMessage"), line: 2 },
        { says: literal("window.postMessage"), line: 3 },
      ],
    },
  ],
});
