import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const RUN = `${process.pid}-${Date.now().toString(36)}`;
const PROJECT = `verdikt-smoke-${RUN}`;
const IMAGE = `verdikt-server:smoke-${RUN}`;

function pickFreePort(): Promise<number> {
  return new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.listen(0, () => {
      const address = probe.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => done(port));
    });
  });
}

const PORT = await pickFreePort();
const ORIGIN = `http://127.0.0.1:${PORT}`;
const ENV = {
  PORT: String(PORT),
  VERDIKT_PUBLIC_URL: ORIGIN,
  VERDIKT_SERVER_IMAGE: IMAGE,
};

function docker(args: string[]): number {
  const result = spawnSync("docker", args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...ENV },
  });
  return result.status ?? 1;
}

function composeArgs(args: string[]): string[] {
  return [
    "compose",
    "--project-name",
    PROJECT,
    "--file",
    "docker-compose.yml",
    ...args,
  ];
}

function compose(args: string[]): number {
  return docker(composeArgs(args));
}

function serverLogs(): string {
  const result = spawnSync(
    "docker",
    composeArgs(["logs", "--no-color", "server"]),
    {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, ...ENV },
    },
  );
  return `${result.stdout}${result.stderr}`;
}

function firstAdminTokens(): string[] {
  const link = new RegExp(
    `${ORIGIN.replaceAll(".", "\\.")}/invite/([A-Za-z0-9_-]{43})`,
    "g",
  );
  return [...serverLogs().matchAll(link)].map((match) => match[1] ?? "");
}

interface Reissue {
  status: number;
  stdout: string;
  stderr: string;
}

function reissueFirstAdminLink(): Reissue {
  const result = spawnSync(
    "docker",
    composeArgs([
      "exec",
      "-T",
      "server",
      "node",
      "dist/cli.js",
      "first-admin-link",
    ]),
    { cwd: ROOT, encoding: "utf8", env: { ...process.env, ...ENV } },
  );
  return {
    status: result.status ?? 1,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

async function expectRefusal({
  response,
  status,
  code,
}: {
  response: Response;
  status: number;
  code: string;
}): Promise<void> {
  const body: unknown = await response.json();
  if (response.status !== status || field(body, "code") !== code) {
    throw new Error(
      `expected ${status} ${code}, got ${response.status} ${JSON.stringify(body)}`,
    );
  }
}

async function accept(token: string): Promise<Response> {
  return fetch(`${ORIGIN}/api/v1/links/accept`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token,
      email: "owner@example.com",
      password: "a first admin password",
      deviceName: "compose smoke test",
      appVersion: "0.0.0",
    }),
  });
}

async function waitUntilReady(): Promise<void> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const ready = await fetch(`${ORIGIN}/ready`).then(
      (response) => response.status === 200,
      () => false,
    );
    if (ready) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("the restarted server never became ready");
}

async function expectAnswer(
  url: string,
  check: (status: number, body: unknown) => string | null,
): Promise<void> {
  const response = await fetch(url);
  const body: unknown = await response.json();
  const problem = check(response.status, body);
  if (problem !== null) {
    throw new Error(
      `${url}: ${problem}, got ${response.status} ${JSON.stringify(body)}`,
    );
  }
  console.log(`ok ${url} ${response.status}`);
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;
}

let failed = false;

try {
  console.log(
    `compose smoke test: project ${PROJECT}, image ${IMAGE}, ${ORIGIN}`,
  );
  if (compose(["up", "--build", "--wait", "--wait-timeout", "300"]) !== 0) {
    throw new Error("docker compose up did not bring the server up healthy");
  }
  await expectAnswer(`${ORIGIN}/health`, (status, body) =>
    status === 200 &&
    field(body, "migrations") === "up" &&
    field(body, "firstAdmin") === "awaited"
      ? null
      : "expected 200 with migrations up and a first admin awaited",
  );
  await expectAnswer(`${ORIGIN}/ready`, (status, body) =>
    status === 200 && field(body, "status") === "up"
      ? null
      : "expected 200 and status up",
  );
  await expectAnswer(`${ORIGIN}/api/v1/compatibility`, (status, body) =>
    status === 200 &&
    typeof field(field(body, "server"), "protocol") === "number"
      ? null
      : "expected 200 with the server's protocol",
  );
  const tokens = firstAdminTokens();
  if (tokens.length !== 1) {
    throw new Error(
      `expected one first admin link in the logs, found ${tokens.length}`,
    );
  }
  const logged = tokens[0] ?? "";
  const reissued = reissueFirstAdminLink();
  const link = new RegExp(
    `^${ORIGIN.replaceAll(".", "\\.")}/invite/([A-Za-z0-9_-]{43})\n$`,
  ).exec(reissued.stdout);
  if (reissued.status !== 0 || link === null) {
    throw new Error(
      `the reissue command failed: ${reissued.status} ${reissued.stdout} ${reissued.stderr}`,
    );
  }
  const token = link[1] ?? "";
  console.log("ok the reissue command wrote a new link alone on stdout");
  await expectRefusal({
    response: await accept(logged),
    status: 410,
    code: "LINK.EXPIRED",
  });
  console.log("ok the link in the logs no longer works");
  const first = await accept(token);
  if (first.status !== 200) {
    throw new Error(
      `the reissued first admin link was refused: ${first.status} ${await first.text()}`,
    );
  }
  console.log("ok the reissued first admin link made an owner");
  await expectRefusal({
    response: await accept(token),
    status: 409,
    code: "LINK.USED",
  });
  console.log("ok the first admin link was refused the second time");
  const refused = reissueFirstAdminLink();
  if (refused.status !== 1 || refused.stdout !== "") {
    throw new Error(
      `the reissue command issued a link next to an owner: ${refused.status} ${refused.stdout}`,
    );
  }
  console.log("ok the reissue command refuses once an owner exists");
  if (compose(["restart", "server"]) !== 0) {
    throw new Error("docker compose restart server failed");
  }
  await waitUntilReady();
  await expectAnswer(`${ORIGIN}/health`, (status, body) =>
    status === 200 && field(body, "firstAdmin") === "claimed"
      ? null
      : "expected 200 with the first admin claimed",
  );
  if (firstAdminTokens().length !== 1) {
    throw new Error("the restarted server issued another first admin link");
  }
  console.log("ok the restarted server issued no other first admin link");
  if (
    compose([
      "exec",
      "-T",
      "server",
      "test",
      "-w",
      "/var/lib/verdikt/blobs",
    ]) !== 0
  ) {
    throw new Error("the server cannot write to its blob volume");
  }
  console.log("ok the server can write to its blob volume");
  console.log("compose smoke test passed");
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
  compose(["logs", "--no-color", "server"]);
} finally {
  compose(["down", "--volumes", "--remove-orphans"]);
  docker(["image", "rm", "--force", IMAGE]);
}

process.exitCode = failed ? 1 : 0;
