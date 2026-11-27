import { suite } from "../../kit/cases.js";
import { electronImport, inMain, inPreload } from "./desktop-sandbox.js";
import { onlySecurityOpensExternalUrls as rule } from "./only-security-opens-external-urls.js";

const says = /^`shell\.openExternal` hands a URL to the operating system/;
const head = electronImport("shell");

suite(rule, {
  accepts: [
    {
      title: "security.ts opening a checked URL",
      file: inMain("security.ts"),
      source: `${head}shell.openExternal(url).catch(() => undefined);`,
    },
    {
      title: "the menu going through the security helper",
      file: inMain("app-menu.ts"),
      source: `import { openExternally } from "./security.js";\nopenExternally("https://verdikt.sh", logger);`,
    },
    {
      title: "other shell methods and an openExternal that is not Electron's",
      file: inMain("app-menu.ts"),
      source: `${head}shell.beep();\nbrowser.openExternal(url);`,
    },
    {
      title: "a spec asserting on a mocked shell",
      file: inMain("app-menu.spec.ts"),
      source: `${head}expect(shell.openExternal).toHaveBeenCalled();`,
    },
  ],
  rejects: [
    {
      title: "the menu opening a URL directly",
      file: inMain("app-menu.ts"),
      source: `${head}void shell.openExternal("https://verdikt.sh");`,
      problems: [{ says, line: 2, column: 6 }],
    },
    {
      title: "an alias, a namespace, a reference and the preload",
      file: inPreload("preload.ts"),
      source: `import { shell as desktopShell } from "electron";\nimport * as electron from "electron";\ndesktopShell.openExternal(url);\nelectron.shell.openExternal(url);\nconst open = desktopShell["openExternal"];`,
      problems: [
        { says, line: 3 },
        { says, line: 4 },
        { says, line: 5 },
      ],
    },
    {
      title: "a security.ts in a subfolder",
      file: inMain("links/security.ts"),
      source: `${head}shell.openExternal(url);`,
      problems: [{ says }],
    },
  ],
});
