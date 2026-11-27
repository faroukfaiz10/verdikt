import { suite } from "../../kit/cases.js";
import { electronImport, inMain } from "./desktop-sandbox.js";
import { onlyMainDrivesTheAppLifecycle as rule } from "./only-main-drives-the-app-lifecycle.js";

const says = (method) =>
  new RegExp(`^Only \`src/main/main\\.ts\` calls \`app\\.${method}\``);
const head = electronImport("app");

suite(rule, {
  accepts: [
    {
      title: "main driving the lifecycle",
      file: inMain("main.ts"),
      source: `${head}if (app.requestSingleInstanceLock()) start();\napp.on("before-quit", stop);\nvoid app.whenReady().then(open);`,
    },
    {
      title: "other app calls anywhere",
      file: inMain("auto-updater.ts"),
      source: `${head}const packaged = app.isPackaged;\napp.getPath("userData");\napp.quit();\napp.enableSandbox();`,
    },
    {
      title: "listeners on things that are not the app",
      file: inMain("host-supervisor.ts"),
      source: `${head}child.on("exit", stop);\nwindow.once("ready-to-show", show);`,
    },
    {
      title: "a spec driving a mocked app",
      file: inMain("main.spec.ts"),
      source: `${head}app.on("ready", ready);`,
    },
  ],
  rejects: [
    {
      title: "lifecycle listeners outside main",
      file: inMain("security.ts"),
      source: `${head}app.on("web-contents-created", guard);\napp.once("ready", ready);\napp.prependListener("quit", stop);`,
      problems: [
        { says: says("on"), line: 2 },
        { says: says("once"), line: 3 },
        { says: says("prependListener"), line: 4 },
      ],
    },
    {
      title: "waiting for ready and locking the instance outside main",
      file: inMain("main-window.ts"),
      source: `import * as electron from "electron";\nawait electron.app.whenReady();\nelectron.app.requestSingleInstanceLock();`,
      problems: [
        { says: says("whenReady"), line: 2 },
        { says: says("requestSingleInstanceLock"), line: 3 },
      ],
    },
    {
      title: "a main.ts in a subfolder is not the entry",
      file: inMain("windows/main.ts"),
      source: `${head}app.on("activate", open);`,
      problems: [{ says: says("on") }],
    },
  ],
});
