import { suite } from "../../kit/cases.js";
import { inMain, inPreload } from "./desktop-sandbox.js";
import { onlyMainWindowLoadsTheApp as rule } from "./only-main-window-loads-the-app.js";

const loadFile = /^The window never loads a file from disk/;
const fileUrl = /^`loadURL` receives a `file:` URL/;
const misplaced = /^Only `src\/main\/main-window\.ts` calls `loadURL`/;
const factory = inMain("main-window.ts");

suite(rule, {
  accepts: [
    {
      title: "the factory loading the renderer source",
      file: factory,
      source: "window.loadURL(options.url).catch(() => undefined);",
    },
    {
      title: "the factory loading the app scheme or the dev server",
      file: factory,
      source:
        'window.loadURL("verdikt-app://app/");\nwindow.loadURL(`http://localhost:${port}/`);',
    },
    {
      title: "a spec on a mocked window",
      file: inMain("main-window.spec.ts"),
      source:
        'window.loadFile("index.html");\ncontents.loadURL("file:///tmp/a.html");',
    },
  ],
  rejects: [
    {
      title: "a file loaded from disk, even in the factory",
      file: factory,
      source: 'window.loadFile(join(root, "index.html"));',
      problems: [{ says: loadFile, line: 1, column: 1 }],
    },
    {
      title: "file URLs in every shape",
      file: factory,
      source:
        'window.loadURL("file:///app/index.html");\nwindow.loadURL(`file://${root}/index.html`);\nwindow.loadURL(pathToFileURL(entry).href);\nwindow.loadURL(url.pathToFileURL(entry).toString());\nwindow.loadURL("FILE:" + path);\nwindow.loadURL(new URL("file:///a").href);',
      problems: [
        { says: fileUrl, line: 1 },
        { says: fileUrl, line: 2 },
        { says: fileUrl, line: 3 },
        { says: fileUrl, line: 4 },
        { says: fileUrl, line: 5 },
        { says: fileUrl, line: 6 },
      ],
    },
    {
      title: "loadURL outside the factory",
      file: inMain("main.ts"),
      source: "mainWindow.webContents.loadURL(rendererSource.url);",
      problems: [{ says: misplaced }],
    },
    {
      title: "the preload loading a file URL",
      file: inPreload("preload.ts"),
      source: 'frame.loadURL("file:///etc/passwd");',
      problems: [{ says: misplaced }, { says: fileUrl }],
    },
  ],
});
