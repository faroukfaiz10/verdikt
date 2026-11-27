import { suite } from "../../kit/cases.js";
import { electronImport, inMain, inPreload } from "./desktop-sandbox.js";
import { mainEnablesTheSandbox as rule } from "./main-enables-the-sandbox.js";

const missing =
  /^This file starts the app but never calls `enableSandboxForAllRenderers\(\)`/;
const late = (call) =>
  new RegExp(
    `^\`${call.replaceAll("(", "\\(").replaceAll(")", "\\)")}\` runs after the app has started`,
  );

const head = electronImport("app");
const security = `import { enableSandboxForAllRenderers } from "./security.js";\n`;

suite(rule, {
  accepts: [
    {
      title: "main calling the security helper first",
      file: inMain("main.ts"),
      source: `${head}${security}registerAppScheme();\nenableSandboxForAllRenderers();\nif (app.requestSingleInstanceLock()) start();\nfunction start() { void app.whenReady().then(open); }`,
    },
    {
      title: "main calling Electron directly",
      file: inMain("main.ts"),
      source: `${head}app.enableSandbox();\nvoid app.whenReady();`,
    },
    {
      title: "a file that does not start the app",
      file: inMain("security.ts"),
      source: `${head}export function enableSandboxForAllRenderers() { app.enableSandbox(); }`,
    },
    {
      title: "a spec of main",
      file: inMain("main.spec.ts"),
      source: `${head}await app.whenReady();`,
    },
    {
      title: "the preload",
      file: inPreload("preload.ts"),
      source: `${head}app.whenReady();`,
    },
  ],
  rejects: [
    {
      title: "main without a sandbox call",
      file: inMain("main.ts"),
      source: `${head}if (app.requestSingleInstanceLock()) start();`,
      problems: [{ says: missing, line: 1, column: 1 }],
    },
    {
      title: "the sandbox enabled inside a function only",
      file: inMain("main.ts"),
      source: `${head}${security}function boot() { enableSandboxForAllRenderers(); }\nboot();\nvoid app.whenReady();`,
      problems: [{ says: missing }],
    },
    {
      title: "an enableSandboxForAllRenderers that is not the security helper",
      file: inMain("main.ts"),
      source: `${head}import { enableSandboxForAllRenderers } from "./sandbox.js";\nenableSandboxForAllRenderers();\nvoid app.whenReady();`,
      problems: [{ says: missing }],
    },
    {
      title: "the sandbox enabled after the app started",
      file: inMain("main.ts"),
      source: `${head}${security}if (app.requestSingleInstanceLock()) start();\nenableSandboxForAllRenderers();`,
      problems: [{ says: late("enableSandboxForAllRenderers()"), line: 4 }],
    },
    {
      title: "another file that starts the app",
      file: inMain("bootstrap.ts"),
      source: `${head}await app.whenReady();`,
      problems: [{ says: missing }],
    },
  ],
});
