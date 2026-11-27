import { suite } from "../../kit/cases.js";
import { applicationContextNeverAborts as rule } from "./application-context-never-aborts.js";
import { inHost } from "./host-sandbox.js";

const file = inHost("main.ts");
const says =
  /^Pass `\{ abortOnError: false \}` to `NestFactory\.createApplicationContext\(\)`/;

suite(rule, {
  accepts: [
    {
      title: "a context that never aborts",
      file,
      source:
        'const app = await NestFactory.createApplicationContext(HostModule.forRoot({ env: null }), { logger: ["error"], abortOnError: false });',
    },
    {
      title: "an application created outside the host",
      file: "/work/verdikt/apps/server/src/main.ts",
      source:
        "const app = await NestFactory.createApplicationContext(AppModule);",
    },
    {
      title: "another factory method",
      file,
      source: "const app = await NestFactory.create(AppModule);",
    },
  ],
  rejects: [
    {
      title: "a context without options",
      file,
      source:
        "const app = await NestFactory.createApplicationContext(HostModule);",
      problems: [{ says, line: 1, column: 19 }],
    },
    {
      title: "options that leave abortOnError unset",
      file,
      source:
        "const app = await NestFactory.createApplicationContext(HostModule, { logger: false });",
      problems: [{ says, line: 1, column: 68 }],
    },
    {
      title: "options that keep abortOnError on",
      file,
      source:
        "const app = await NestFactory.createApplicationContext(HostModule, { abortOnError: true });",
      problems: [{ says }],
    },
    {
      title: "options passed through a variable",
      file,
      source:
        "const app = await NestFactory.createApplicationContext(HostModule, options);",
      problems: [{ says }],
    },
  ],
});
