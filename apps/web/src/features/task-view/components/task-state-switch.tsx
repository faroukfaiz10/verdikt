import type { TaskRunning, TaskState } from "@repo/sdk";
import { Play, Power } from "lucide-react";

import { TaskStateDot } from "~/components/task-state-dot";
import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";

type TaskStateSwitchProps = {
  state: TaskState;
  running: TaskRunning | undefined;
  sessionOn: boolean;
  disabledReason: string | null;
  onTurn: (state: TaskState) => void;
};

type Reading = "on" | "ready" | "paused" | "off";

const LABELS: Record<Reading, string> = {
  on: "On",
  ready: "Ready",
  paused: "Paused",
  off: "Off",
};

const TURNS_ON: Record<Exclude<Reading, "on" | "ready">, string> = {
  paused: "Resume",
  off: "Turn on",
};

const TURNS_ON_HINTS: Record<keyof typeof TURNS_ON, string> = {
  paused: "Run launch again, then resume",
  off: "Run launch, then resume",
};

function readingOf({
  state,
  running,
  sessionOn,
}: Pick<TaskStateSwitchProps, "state" | "running" | "sessionOn">): Reading {
  if (state === "off") {
    return "off";
  }
  if (sessionOn || running === undefined || running === "running") {
    return "on";
  }
  return running === "ready" ? "ready" : "paused";
}

export function TaskStateSwitch({
  state,
  running,
  sessionOn,
  disabledReason,
  onTurn,
}: TaskStateSwitchProps) {
  const reading = readingOf({ state, running, sessionOn });
  const on = reading === "on" || reading === "ready";
  const blocked = on ? null : disabledReason;
  return (
    <span className="flex items-center gap-2">
      <span
        className={cn(
          "flex items-center gap-1.5",
          reading === "on" && "text-success",
        )}
      >
        <TaskStateDot state={reading === "on" ? "on" : "off"} />
        {LABELS[reading]}
      </span>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="xs"
            variant="outline"
            aria-disabled={blocked === null ? undefined : true}
            onClick={() => {
              if (blocked === null) {
                onTurn(on ? "off" : "on");
              }
            }}
          >
            {on ? <Power aria-hidden="true" /> : <Play aria-hidden="true" />}
            {on ? "Turn off" : TURNS_ON[reading]}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {blocked ??
            (on
              ? "Stop its sessions and run teardown"
              : TURNS_ON_HINTS[reading])}
        </TooltipContent>
      </Tooltip>
    </span>
  );
}
