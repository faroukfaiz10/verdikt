import { suite } from "../../kit/cases.js";
import { browserWindowIsLockedDown as rule } from "./browser-window-is-locked-down.js";
import { electronImport, inMain } from "./desktop-sandbox.js";

const misplaced =
  /^Only `src\/main\/main-window\.ts` creates a `BrowserWindow`/;
const unreadable = /^This `BrowserWindow` gets options the linter cannot read/;
const missing = (key, value) =>
  new RegExp(`^\`webPreferences\` must set \`${key}: ${value}\``);
const unsafe = (key) => new RegExp(`^\`webPreferences\\.${key}\` is set`);

const head = electronImport("BrowserWindow");
const locked =
  "contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInWorker: false";
const windowWith = (preferences) =>
  `${head}new BrowserWindow({ show: false, webPreferences: { preload: path, ${preferences} } });`;
const factory = inMain("main-window.ts");

suite(rule, {
  accepts: [
    {
      title: "the main window factory with locked-down preferences",
      file: factory,
      source: `${head}const window = new BrowserWindow({ width: 1280, ...(isMac ? { titleBarStyle: "hiddenInset" } : {}), webPreferences: { preload: path, ${locked}, webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, spellcheck: false } });`,
    },
    {
      title: "an aliased import read through a namespace",
      file: factory,
      source: `import * as electron from "electron";\nnew electron.BrowserWindow({ webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });`,
    },
    {
      title: "BrowserWindow statics used anywhere",
      file: inMain("main.ts"),
      source: `${head}BrowserWindow.getAllWindows();`,
    },
    {
      title: "a BrowserWindow that is not Electron's",
      file: inMain("app-menu.ts"),
      source: "class BrowserWindow {}\nnew BrowserWindow();",
    },
    {
      title: "a spec building a window on a mock",
      file: inMain("main-window.spec.ts"),
      source: `${head}new BrowserWindow({});`,
    },
    {
      title: "a file outside the desktop",
      file: "/work/verdikt/apps/web/src/main.ts",
      source: `${head}new BrowserWindow({});`,
    },
  ],
  rejects: [
    {
      title: "a window outside the factory",
      file: inMain("settings.ts"),
      source: windowWith(locked),
      problems: [{ says: misplaced, line: 2 }],
    },
    {
      title: "a main-window.ts in a subfolder is not the factory",
      file: inMain("windows/main-window.ts"),
      source: windowWith(locked),
      problems: [{ says: misplaced }],
    },
    {
      title: "the required flags missing or set to the wrong value",
      file: factory,
      source: windowWith("contextIsolation: false, nodeIntegration: isDev"),
      problems: [
        { says: missing("sandbox", "true") },
        { says: missing("contextIsolation", "true") },
        { says: missing("nodeIntegration", "false") },
      ],
    },
    {
      title: "every preference that opens the renderer",
      file: factory,
      source: windowWith(
        `${locked.replace("nodeIntegrationInWorker: false", "nodeIntegrationInWorker: true")}, nodeIntegrationInSubFrames: true, webSecurity: false, allowRunningInsecureContent: true, experimentalFeatures: true, enableBlinkFeatures: "CSSPaint", webviewTag: true`,
      ),
      problems: [
        { says: unsafe("nodeIntegrationInWorker") },
        { says: unsafe("nodeIntegrationInSubFrames") },
        { says: unsafe("webSecurity") },
        { says: unsafe("allowRunningInsecureContent") },
        { says: unsafe("experimentalFeatures") },
        { says: unsafe("enableBlinkFeatures") },
        { says: unsafe("webviewTag") },
      ],
    },
    {
      title: "options passed as a variable",
      file: factory,
      source: `${head}new BrowserWindow(options);`,
      problems: [{ says: unreadable }],
    },
    {
      title: "no options at all",
      file: factory,
      source: `${head}new BrowserWindow();`,
      problems: [{ says: unreadable }],
    },
    {
      title: "preferences missing, built elsewhere or spread",
      file: factory,
      source: `${head}new BrowserWindow({ show: false });\nnew BrowserWindow({ webPreferences: preferences });\nnew BrowserWindow({ webPreferences: { ...defaults, ${locked} } });`,
      problems: [
        { says: unreadable, line: 2 },
        { says: unreadable, line: 3 },
        { says: unreadable, line: 4 },
      ],
    },
    {
      title: "a spread that could carry webPreferences",
      file: factory,
      source: `${head}new BrowserWindow({ ...base, webPreferences: { ${locked} } });\nnew BrowserWindow({ ...(dev ? { webPreferences: loose } : {}), webPreferences: { ${locked} } });`,
      problems: [
        { says: unreadable, line: 2 },
        { says: unreadable, line: 3 },
      ],
    },
  ],
});
