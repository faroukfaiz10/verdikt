import "reflect-metadata";
import type { INestApplicationContext } from "@nestjs/common";

import { AccountsService } from "~/accounts/accounts.service";
import { createCli } from "~/app.factory";

const COMMANDS = ["first-admin-link"] as const;

const USAGE = `Usage: node dist/cli.js ${COMMANDS.join(" | ")}`;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function issueFirstAdminLink(
  app: INestApplicationContext,
): Promise<number> {
  const { issued, refusal } = await app
    .get(AccountsService)
    .reissueFirstAdminLink();
  if (issued === null) {
    process.stderr.write(`${refusal}\n`);
    return 1;
  }
  process.stdout.write(`${issued.url}\n`);
  return 0;
}

async function firstAdminLink(): Promise<number> {
  let app: INestApplicationContext | null = null;
  let code: number;
  try {
    app = await createCli();
    code = await issueFirstAdminLink(app);
  } catch (error) {
    process.stderr.write(
      `Could not issue a first admin link: ${messageOf(error)}\n`,
    );
    code = 1;
  }
  try {
    await app?.close();
  } catch (error) {
    process.stderr.write(
      `Could not close the database connection: ${messageOf(error)}\n`,
    );
    return 1;
  }
  return code;
}

async function run(command: string | null): Promise<number> {
  if (command === "first-admin-link") {
    return firstAdminLink();
  }
  process.stderr.write(`${USAGE}\n`);
  return 1;
}

run(process.argv[2] ?? null).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    process.stderr.write(`${messageOf(error)}\n`);
    process.exitCode = 1;
  },
);
