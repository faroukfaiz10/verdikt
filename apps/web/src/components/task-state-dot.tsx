import type { TaskState } from "@repo/sdk";

import { cn } from "~/lib/cn";

type TaskStateDotProps = {
  state: TaskState;
  tone?: "task" | "session";
};

const STATE_CLASSES: Record<"task" | "session", Record<TaskState, string>> = {
  task: { on: "bg-success", off: "bg-muted-foreground/60" },
  session: { on: "bg-success", off: "bg-muted-foreground/40" },
};

export function TaskStateDot({ state, tone = "task" }: TaskStateDotProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        STATE_CLASSES[tone][state],
      )}
    />
  );
}
