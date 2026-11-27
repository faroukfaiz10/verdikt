import { Link } from "@tanstack/react-router";

import { cn } from "~/lib/cn";

type WorkTitleProps = {
  taskId: string;
  title: string;
  tone?: "title" | "muted";
};

const TONE_CLASSES = {
  title: "text-item-title hover:underline hover:underline-offset-4",
  muted: "text-intro-muted hover:text-foreground",
} as const;

export function WorkTitle({ taskId, title, tone = "title" }: WorkTitleProps) {
  return (
    <Link
      to="/tasks/$taskId"
      params={{ taskId }}
      title={`Open the task: ${title}`}
      className={cn(
        "app-no-drag min-w-0 truncate rounded-sm",
        TONE_CLASSES[tone],
      )}
    >
      {title}
    </Link>
  );
}
