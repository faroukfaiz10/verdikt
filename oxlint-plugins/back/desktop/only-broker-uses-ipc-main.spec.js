import { suite } from "../../kit/cases.js";
import { inMain, inPreload } from "./desktop-sandbox.js";
import { onlyBrokerUsesIpcMain as rule } from "./only-broker-uses-ipc-main.js";

const says = /^Only a `src\/main\/\*-broker\.ts` file uses `ipcMain`/;

suite(rule, {
  accepts: [
    {
      title: "the host port broker",
      file: inMain("host-port-broker.ts"),
      source: `import { ipcMain, type IpcMainEvent } from "electron";\nipcMain.on(HOST_PORT_REQUEST, listener);`,
    },
    {
      title: "another broker",
      file: inMain("settings-broker.ts"),
      source: `import * as electron from "electron";\nelectron.ipcMain.handle(SETTINGS_READ, read);`,
    },
    {
      title: "the event types outside a broker",
      file: inMain("security.ts"),
      source: `import type { IpcMainEvent } from "electron";\nimport { type IpcMainInvokeEvent, app } from "electron";`,
    },
    {
      title: "a broker spec on a mocked ipcMain",
      file: inMain("host-port-broker.spec.ts"),
      source: `import { ipcMain } from "electron";\nipcMain.emit(HOST_PORT_REQUEST);`,
    },
  ],
  rejects: [
    {
      title: "ipcMain imported outside a broker",
      file: inMain("main.ts"),
      source: `import { app, ipcMain } from "electron";\nipcMain.handle(CHANNEL, read);`,
      problems: [{ says, line: 1, column: 15 }],
    },
    {
      title: "through a namespace, an alias and a re-export",
      file: inMain("app-menu.ts"),
      source: `import electron from "electron";\nimport { ipcMain as bus } from "electron";\nexport { ipcMain } from "electron";\nelectron.ipcMain.on(CHANNEL, listener);`,
      problems: [
        { says, line: 2 },
        { says, line: 3 },
        { says, line: 4 },
      ],
    },
    {
      title: "a broker outside src/main",
      file: inPreload("host-port-broker.ts"),
      source: `import { ipcMain } from "electron";`,
      problems: [{ says }],
    },
  ],
});
