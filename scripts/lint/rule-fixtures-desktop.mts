import { blockingCalls, type Sample } from "./rule-fixtures-kit.mts";

export type DesktopPackage = { config: string; scope: string };

const lines = (...parts: string[]): string => `${parts.join("\n")}\n`;

const rule = (id: string): string => `verdikt-desktop/${id}`;

const BRIDGE = `import { DESKTOP_GLOBAL, HOST_PORT_REQUEST } from "@repo/sdk/electron-bridge";`;

export function desktopSamples(pkg: DesktopPackage): Sample[] {
  const main = `${pkg.scope}/main`;
  const preload = `${pkg.scope}/preload`;
  return [
    ...blockingCalls(main),
    {
      guards:
        "a bundle config lists the import condition, so a require() of a dual package bundles its ES build",
      path: `${main}/lint-fixture-bundle/tsdown.config.ts`,
      source: lines(
        "export const lintFixtureBundle = {",
        `  inputOptions: { resolve: { conditionNames: ["source", "import"] } },`,
        "};",
      ),
      fires: ["verdikt-style/tsdown-resolves-source-alone"],
      silent: [],
    },
    {
      guards:
        "a main file opens its own window with loose preferences and loads a file",
      path: `${main}/lint-fixture-window.ts`,
      source: lines(
        `import { BrowserWindow } from "electron";`,
        "",
        "export function lintFixtureWindow(): BrowserWindow {",
        "  const window = new BrowserWindow({",
        "    webPreferences: { contextIsolation: false, webSecurity: false },",
        "  });",
        `  void window.loadFile("index.html");`,
        `  void window.loadURL("file:///index.html");`,
        "  return window;",
        "}",
      ),
      fires: [
        rule("browser-window-is-locked-down"),
        rule("only-main-window-loads-the-app"),
      ],
      silent: [],
    },
    {
      guards:
        "a main file opens URLs, listens on ipcMain with a literal channel, registers a scheme and forks a process",
      path: `${main}/lint-fixture-shortcuts.ts`,
      source: lines(
        `import { spawn } from "node:child_process";`,
        "",
        `import { ipcMain, protocol, shell, utilityProcess } from "electron";`,
        "",
        "export function lintFixtureShortcuts(entry: string): void {",
        `  void shell.openExternal("https://verdikt.sh");`,
        `  ipcMain.on("verdikt:lint-fixture", () => undefined);`,
        `  protocol.handle("lint-fixture", () => new Response(""));`,
        "  utilityProcess.fork(entry);",
        `  spawn("ls");`,
        "}",
      ),
      fires: [
        rule("only-security-opens-external-urls"),
        rule("only-broker-uses-ipc-main"),
        rule("ipc-channels-come-from-the-bridge"),
        rule("only-app-protocol-registers-schemes"),
        rule("only-host-supervisor-spawns-processes"),
      ],
      silent: [],
    },
    {
      guards: "a broker listens on a bridge constant",
      path: `${main}/lint-fixture-broker.ts`,
      source: lines(
        BRIDGE,
        `import { ipcMain } from "electron";`,
        "",
        "export function lintFixtureBroker(): void {",
        "  ipcMain.on(HOST_PORT_REQUEST, () => undefined);",
        "}",
        "",
        "export const lintFixtureGlobal = DESKTOP_GLOBAL;",
      ),
      silent: [
        rule("only-broker-uses-ipc-main"),
        rule("ipc-channels-come-from-the-bridge"),
      ],
      fires: [],
    },
    {
      guards:
        "a second entry starts the app without the sandbox and reaches into core",
      path: `${main}/lint-fixture-entry.ts`,
      source: lines(
        `import { app } from "electron";`,
        "",
        `import type { CoreConfigService } from "@repo/core/modules/config/config.service";`,
        "",
        "export type LintFixtureConfig = CoreConfigService;",
        "",
        "void app.whenReady();",
      ),
      fires: [
        rule("only-main-drives-the-app-lifecycle"),
        rule("main-enables-the-sandbox"),
        rule("imports-stay-in-bounds"),
      ],
      silent: [],
    },
    {
      guards:
        "a spec mocks windows, shell, ipcMain, protocol, fork and the lifecycle",
      path: `${main}/lint-fixture-mocks.spec.ts`,
      source: lines(
        `import { app, BrowserWindow, ipcMain, protocol, shell, utilityProcess } from "electron";`,
        "",
        "export function lintFixtureMocks(entry: string): void {",
        "  const window = new BrowserWindow({});",
        `  void window.loadFile("index.html");`,
        `  void shell.openExternal("https://verdikt.sh");`,
        `  ipcMain.emit("verdikt:lint-fixture");`,
        `  protocol.handle("lint-fixture", () => new Response(""));`,
        "  utilityProcess.fork(entry);",
        `  app.on("ready", () => undefined);`,
        "  void app.whenReady();",
        "}",
      ),
      silent: [
        rule("browser-window-is-locked-down"),
        rule("only-main-window-loads-the-app"),
        rule("only-security-opens-external-urls"),
        rule("only-broker-uses-ipc-main"),
        rule("ipc-channels-come-from-the-bridge"),
        rule("only-app-protocol-registers-schemes"),
        rule("only-host-supervisor-spawns-processes"),
        rule("only-main-drives-the-app-lifecycle"),
        rule("main-enables-the-sandbox"),
      ],
      fires: [],
    },
    {
      guards: "a spec reaches into the database",
      path: `${main}/lint-fixture-database.spec.ts`,
      source: lines(
        `import type { Database } from "@repo/db";`,
        "",
        "export type LintFixtureDatabase = Database;",
      ),
      fires: [rule("imports-stay-in-bounds")],
      silent: [],
    },
    {
      guards:
        "a preload exposes ipcRenderer twice, imports Node and sends a literal",
      path: `${preload}/lint-fixture-bridge.ts`,
      source: lines(
        `import { readFileSync } from "node:fs";`,
        "",
        `import { contextBridge, ipcRenderer } from "electron";`,
        "",
        `contextBridge.exposeInMainWorld("lintFixture", { ipc: ipcRenderer });`,
        `contextBridge.exposeInMainWorld("lintFixtureFiles", { readFileSync });`,
        `ipcRenderer.send("verdikt:lint-fixture");`,
      ),
      fires: [
        rule("preload-exposes-one-bridge"),
        rule("imports-stay-in-bounds"),
        rule("ipc-channels-come-from-the-bridge"),
      ],
      silent: [],
    },
  ];
}
