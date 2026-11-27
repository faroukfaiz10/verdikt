import type { ScriptName, ScriptRun, ScriptRunEnd } from "@repo/sdk";

import { formatSeconds } from "~/lib/format";
import { messageText } from "~/lib/message-text";
import type { MessageCode } from "~/lib/messages";
import { scriptFileName } from "~/lib/script-file";

type ScriptMessages = { declined: MessageCode; failed: MessageCode };

const SCRIPT_MESSAGES = {
  launch: {
    declined: "SCRIPT.LAUNCH_DECLINED",
    failed: "SCRIPT.LAUNCH_FAILED",
  },
  teardown: {
    declined: "SCRIPT.TEARDOWN_DECLINED",
    failed: "SCRIPT.TEARDOWN_FAILED",
  },
} as const satisfies Record<ScriptName, ScriptMessages>;

export function scriptMessages(
  script: ScriptName,
): (typeof SCRIPT_MESSAGES)[ScriptName] {
  return SCRIPT_MESSAGES[script];
}

function secondsBetween(startedAt: string | null, endedAt: string | null) {
  if (startedAt === null || endedAt === null) {
    return null;
  }
  return (Date.parse(endedAt) - Date.parse(startedAt)) / 1000;
}

function endOf(file: string, end: ScriptRunEnd): string {
  const seconds = secondsBetween(end.startedAt, end.endedAt);
  const after = seconds === null ? null : formatSeconds(seconds);
  switch (end.failure) {
    case "exit":
    case null:
      return end.exitCode === null || after === null
        ? messageText("SCRIPT.STOPPED_EARLY", { file })
        : messageText("SCRIPT.EXITED", {
            file,
            code: String(end.exitCode),
            seconds: after,
          });
    case "signal":
      return end.signal === null || after === null
        ? messageText("SCRIPT.STOPPED_EARLY", { file })
        : messageText("SCRIPT.SIGNALED", {
            file,
            signal: end.signal,
            seconds: after,
          });
    case "spawn":
      return messageText("SCRIPT.NOT_STARTED", { file });
    case "prepare":
      return messageText("SCRIPT.NOT_PREPARED", { file });
    case "unreadable":
      return messageText("SCRIPT.UNREADABLE", { file });
    case "interrupted":
      return messageText("SCRIPT.INTERRUPTED", { file });
    case "stopped":
      return messageText("SCRIPT.STOPPED", { file });
  }
}

export function scriptEndLine(run: ScriptRun): string | null {
  const file = scriptFileName(run);
  if (run.state.status === "idle") {
    return messageText("SCRIPT.NEVER_RAN", { file });
  }
  const { end } = run.state;
  if (run.state.status !== "failed" || end === null) {
    return null;
  }
  return endOf(file, end);
}

export function scriptPathLines(run: ScriptRun): string[] {
  const pathSeen = run.state.end?.pathSeen ?? null;
  if (run.state.status !== "failed" || pathSeen === null) {
    return [];
  }
  return [
    messageText("SCRIPT.PATH_SEEN", { file: scriptFileName(run) }),
    pathSeen,
  ];
}
