import { suite } from "../../kit/cases.js";
import { electronImport, inMain } from "./desktop-sandbox.js";
import { onlyAppProtocolRegistersSchemes as rule } from "./only-app-protocol-registers-schemes.js";

const says = (method) =>
  new RegExp(
    `^Only \`src/main/app-protocol\\.ts\` calls \`protocol\\.${method}\``,
  );
const head = electronImport("protocol");

suite(rule, {
  accepts: [
    {
      title: "app-protocol.ts registering and serving the scheme",
      file: inMain("app-protocol.ts"),
      source: `${head}protocol.registerSchemesAsPrivileged([]);\nprotocol.handle(APP_SCHEME, serve);`,
    },
    {
      title: "a read-only question and a protocol that is not Electron's",
      file: inMain("main.ts"),
      source: `${head}protocol.isProtocolHandled(APP_SCHEME);\nconst scheme = new URL(url).protocol;\nrouter.handle(request);`,
    },
    {
      title: "a spec of the protocol",
      file: inMain("app-protocol.spec.ts"),
      source: `${head}protocol.handle("verdikt", serve);`,
    },
  ],
  rejects: [
    {
      title: "the scheme registered and served from main",
      file: inMain("main.ts"),
      source: `${head}protocol.registerSchemesAsPrivileged([]);\nprotocol.handle(APP_SCHEME, serve);`,
      problems: [
        { says: says("registerSchemesAsPrivileged"), line: 2 },
        { says: says("handle"), line: 3 },
      ],
    },
    {
      title:
        "the legacy register and intercept methods, and a session's protocol",
      file: inMain("security.ts"),
      source: `${head}protocol.registerFileProtocol("app", serve);\nprotocol.interceptHttpProtocol("https", serve);\nsession.defaultSession.protocol.handle("app", serve);\nprotocol.unhandle("app");`,
      problems: [
        { says: says("registerFileProtocol") },
        { says: says("interceptHttpProtocol") },
        { says: says("handle") },
        { says: says("unhandle") },
      ],
    },
  ],
});
