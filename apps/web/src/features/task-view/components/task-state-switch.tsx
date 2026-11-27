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

type Reading = "on" | "ready" | "off";

const LABELS: Record<Reading, string> = {
  on: "On",
  ready: "Ready",
  off: "Off",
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
  return running === "ready" ? "ready" : "off";
}

export function TaskStateSwitch({
  state,
  running,
  sessionOn,
  disabledReason,
  onTurn,
}: TaskStateSwitchProps) {
  const reading = readingOf({ state, running, sessionOn });
  const on = reading !== "off";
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
            {on ? "Turn off" : "Turn on"}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {blocked ??
            (on
              ? "Stop its sessions and run teardown"
              : "Run launch, then resume")}
        </TooltipContent>
      </Tooltip>
    </span>
  );
}
