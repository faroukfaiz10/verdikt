import { suite } from "../../kit/cases.js";
import { inMain, inPreload } from "./desktop-sandbox.js";
import { preloadExposesOneBridge as rule } from "./preload-exposes-one-bridge.js";

const twice = /^The preload already exposes a global through `contextBridge`/;
const leak = /^This hands `ipcRenderer` to the page/;
const methodLeak =
  /^This hands `ipcRenderer` or one of its methods to the page/;

const head = `import { contextBridge, ipcRenderer } from "electron";\nimport { DESKTOP_GLOBAL, HOST_PORT_REQUEST } from "@repo/sdk/electron-bridge";\n`;
const preload = inPreload("preload.ts");

suite(rule, {
  accepts: [
    {
      title: "one bridge object with data",
      file: preload,
      source: `${head}const bridge = { platform: process.platform, versions: { electron: process.versions.electron } };\ncontextBridge.exposeInMainWorld(DESKTOP_GLOBAL, bridge);`,
    },
    {
      title: "a function that sends one fixed channel",
      file: preload,
      source: `${head}contextBridge.exposeInMainWorld(DESKTOP_GLOBAL, { requestPort: () => ipcRenderer.send(HOST_PORT_REQUEST) });`,
    },
    {
      title: "main is not a preload",
      file: inMain("main.ts"),
      source: `${head}contextBridge.exposeInMainWorld("a", ipcRenderer);\ncontextBridge.exposeInMainWorld("b", {});`,
    },
    {
      title: "a preload spec on a mocked bridge",
      file: inPreload("preload.spec.ts"),
      source: `${head}contextBridge.exposeInMainWorld("a", ipcRenderer);\ncontextBridge.exposeInMainWorld("b", {});`,
    },
  ],
  rejects: [
    {
      title: "two globals exposed",
      file: preload,
      source: `${head}contextBridge.exposeInMainWorld(DESKTOP_GLOBAL, {});\ncontextBridge.exposeInIsolatedWorld(1, "extra", {});`,
      problems: [{ says: twice, line: 4 }],
    },
    {
      title: "ipcRenderer itself, directly or through a variable",
      file: preload,
      source: `${head}const ipc = ipcRenderer;\ncontextBridge.exposeInMainWorld(DESKTOP_GLOBAL, ipc);`,
      problems: [{ says: leak, line: 4 }],
    },
    {
      title: "an object carrying ipcRenderer, its methods or a getter for it",
      file: preload,
      source: `${head}const api = { ipc: ipcRenderer };\ncontextBridge.exposeInMainWorld(DESKTOP_GLOBAL, { nested: { send: ipcRenderer.send } });\ncontextBridge.exposeInMainWorld("a", { invoke: ipcRenderer.invoke.bind(ipcRenderer) });\ncontextBridge.exposeInMainWorld("b", { get: () => ipcRenderer });\ncontextBridge.exposeInMainWorld("c", { ...ipcRenderer });\ncontextBridge.exposeInMainWorld("d", api);`,
      problems: [
        { says: methodLeak, line: 4 },
        { says: twice, line: 5 },
        { says: methodLeak, line: 5 },
        { says: twice, line: 6 },
        { says: leak, line: 6 },
        { says: twice, line: 7 },
        { says: leak, line: 7 },
        { says: twice, line: 8 },
        { says: leak, line: 8 },
      ],
    },
    {
      title: "a namespace import of electron",
      file: inPreload("bridge.ts"),
      source: `import * as electron from "electron";\nelectron.contextBridge.exposeInMainWorld("verdikt", electron.ipcRenderer);`,
      problems: [{ says: leak }],
    },
  ],
});
