import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

type Running = { pid: number; ppid: number; start: string };

const GRACE_MS = 5_000;
const POLL_MS = 100;
const PARENT_CHECK_MS = 1_000;
const DONE = "done";

function processTable(): Running[] {
  const output = execFileSync("ps", ["-A", "-o", "pid=,ppid=,stat=,lstart="], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
  });
  return output.split("\n").flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+?)\s*$/.exec(line);
    if (match === null || match[3]?.startsWith("Z")) return [];
    return [
      { pid: Number(match[1]), ppid: Number(match[2]), start: match[4] ?? "" },
    ];
  });
}

function sameProcess(a: Running, b: Running): boolean {
  return a.pid === b.pid && a.start === b.start;
}

function treeOf(roots: Running[], table: Running[]): Running[] {
  const tree = table.filter((entry) =>
    roots.some((root) => sameProcess(entry, root)),
  );
  for (let index = 0; index < tree.length; index += 1) {
    const parent = tree[index];
    for (const entry of table) {
      if (entry.ppid === parent?.pid && !tree.includes(entry)) tree.push(entry);
    }
  }
  return tree;
}

function stillRunning(tree: Running[]): Running[] {
  const table = processTable();
  return tree.filter((entry) =>
    table.some((current) => sameProcess(current, entry)),
  );
}

function signalAll(tree: Running[], signal: NodeJS.Signals): void {
  for (const entry of tree) {
    try {
      process.kill(entry.pid, signal);
    } catch {
      continue;
    }
  }
}

async function stopTree(root: Running): Promise<void> {
  const tree = treeOf([root], processTable());
  signalAll(tree, "SIGTERM");
  const deadline = Date.now() + GRACE_MS;
  while (stillRunning(tree).length > 0 && Date.now() < deadline) {
    await sleep(POLL_MS);
  }
  const survivors = stillRunning(tree);
  if (survivors.length === 0) return;
  console.error(
    `killing ${survivors.length} process(es) still running ${GRACE_MS} ms after SIGTERM: ${survivors.map((entry) => entry.pid).join(", ")}`,
  );
  signalAll(treeOf(survivors, processTable()), "SIGKILL");
}

function startReaper(root: Running): ChildProcess {
  const reaper = spawn(
    process.execPath,
    [...process.execArgv, import.meta.filename, String(root.pid), root.start],
    { detached: true, stdio: ["pipe", "ignore", "inherit"] },
  );
  reaper.unref();
  reaper.stdin.on("error", () => null);
  return reaper;
}

export function superviseChild(child: ChildProcess): void {
  const root = processTable().find((entry) => entry.pid === child.pid);
  if (root === undefined) {
    child.on("error", (error) => {
      console.error(error.message);
      process.exit(1);
    });
    return;
  }
  const reaper = startReaper(root);
  let stopping: Promise<void> | null = null;
  const stop = (): void => {
    stopping ??= stopTree(root);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  process.on("SIGHUP", stop);
  const parent = process.ppid;
  setInterval(() => {
    if (process.ppid !== parent) stop();
  }, PARENT_CHECK_MS).unref();
  child.on("exit", (code) => {
    void (stopping ?? Promise.resolve()).then(() => {
      reaper.stdin?.end(`${DONE}\n`, () => process.exit(code ?? 0));
    });
  });
}

async function reap(pid: number, start: string): Promise<void> {
  const parent = { released: false };
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk: string) => {
    if (chunk.includes(DONE)) parent.released = true;
  });
  await new Promise((resolve) => {
    process.stdin.on("close", resolve);
    process.stdin.on("end", resolve);
  });
  if (!parent.released) await stopTree({ pid, ppid: 0, start });
  process.exit(0);
}

if (process.argv[1] === import.meta.filename) {
  process.on("SIGINT", () => null);
  process.on("SIGHUP", () => null);
  await reap(Number(process.argv[2]), process.argv[3] ?? "");
}
