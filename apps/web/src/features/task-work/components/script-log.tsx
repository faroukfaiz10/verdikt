import type { ScriptLogLine, ScriptRun } from "@repo/sdk";
import { useState } from "react";

import { VirtualList } from "~/components/virtual-list";
import {
  scriptEndLine,
  scriptPathLines,
} from "~/features/task-work/lib/script-end";
import { cn } from "~/lib/cn";
import { MESSAGES } from "~/lib/messages";

type LogTone = "plain" | "muted" | "error";

type LogRow = { key: string; text: string; tone: LogTone; cursor: boolean };

const ROW_HEIGHT = 17;
const TRACE = "+ ";

function lastErrorBlock(lines: readonly ScriptLogLine[]): Set<number> {
  const block = new Set<number>();
  let index = lines.findLastIndex((line) => line.stream === "err");
  while (index >= 0 && lines[index]?.stream === "err") {
    block.add(lines[index]?.n ?? -1);
    index -= 1;
  }
  return block;
}

function row(key: string, line: { text: string; tone: LogTone }): LogRow {
  return { key, ...line, cursor: false };
}

function logRowsOf(run: ScriptRun, inset: boolean): LogRow[] {
  const failed = run.state.status === "failed";
  const errors = failed ? lastErrorBlock(run.lines) : new Set<number>();
  const port = run.port === null ? "" : ` · VERDIKT_PORT=${String(run.port)}`;
  const rows: LogRow[] = [
    ...(inset
      ? []
      : [
          row("head", { text: `${run.worktree}${port}`, tone: "muted" }),
          row("gap", { text: "", tone: "plain" }),
        ]),
    row("command", { text: `$ ${run.file}`, tone: "muted" }),
  ];
  if (run.dropped > 0) {
    rows.push(
      row("dropped", { text: MESSAGES["SCRIPT.DROPPED"].text, tone: "muted" }),
    );
  }
  for (const line of run.lines) {
    let tone: LogTone = "plain";
    if (line.text.startsWith(TRACE)) {
      tone = "muted";
    } else if (errors.has(line.n)) {
      tone = "error";
    }
    rows.push(row(String(line.n), { text: line.text, tone }));
  }
  const end = scriptEndLine(run);
  if (end !== null) {
    rows.push(
      row("end-gap", { text: "", tone: "plain" }),
      row("end", { text: end, tone: "error" }),
      ...scriptPathLines(run).map((text, index) =>
        row(`path-${String(index)}`, { text, tone: "muted" }),
      ),
    );
  }
  if (run.state.status === "running") {
    rows.push({
      key: `cursor-${String(run.next)}`,
      text: "",
      tone: "plain",
      cursor: true,
    });
  }
  return rows;
}

function rowKey(line: LogRow): string {
  return line.key;
}

function rowHeight(): number {
  return ROW_HEIGHT;
}

function renderRow(line: LogRow) {
  return (
    <div
      className={cn(
        "flex h-full items-center px-4 whitespace-pre",
        line.tone === "muted" && "text-muted-foreground",
        line.tone === "error" && "text-destructive",
      )}
    >
      {line.cursor ? (
        <span aria-hidden="true" className="h-full w-2 bg-muted-foreground" />
      ) : (
        line.text || " "
      )}
    </div>
  );
}

export function ScriptLog({
  run,
  inset = false,
}: {
  run: ScriptRun;
  inset?: boolean;
}) {
  const [following, setFollowing] = useState(true);
  const rows = logRowsOf(run, inset);
  return (
    <VirtualList
      role="log"
      aria-label={`${run.script} log`}
      tabIndex={0}
      className={cn(
        "min-h-0 flex-1 overflow-auto font-mono",
        inset ? "bg-code py-2 text-detail" : "bg-background py-3 text-row",
      )}
      rows={rows}
      rowKey={rowKey}
      rowHeight={rowHeight}
      keepMounted={[]}
      keepVisible={following ? (rows.at(-1)?.key ?? null) : null}
      renderRow={renderRow}
      onScroll={(event) => {
        const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
        setFollowing(scrollTop + clientHeight >= scrollHeight - ROW_HEIGHT);
      }}
    />
  );
}
