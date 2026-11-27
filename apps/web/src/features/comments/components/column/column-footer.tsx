import type { CommentThread } from "@repo/sdk";
import { ChevronDown } from "lucide-react";
import { type ReactNode, type Ref, useState } from "react";

import { Button } from "~/components/ui/button";
import { ResolvedCard } from "~/features/comments/components/column/resolved-card";

type ColumnFooterProps = {
  outdated: readonly CommentThread[];
  resolved: readonly CommentThread[];
  now: Date;
  onReopen: (thread: CommentThread) => void;
  children: (thread: CommentThread) => ReactNode;
  ref?: Ref<HTMLDivElement>;
};

function ResolvedGroup({
  resolved,
  now,
  onReopen,
}: Omit<ColumnFooterProps, "outdated" | "children" | "ref">) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Button
        variant="ghost-muted"
        size="xs"
        className="-ml-1 self-start"
        aria-expanded={expanded}
        onClick={() => {
          setExpanded(!expanded);
        }}
      >
        Resolved{" "}
        <span className="font-normal tabular-nums">{resolved.length}</span>
        <ChevronDown
          aria-hidden="true"
          className={expanded ? "rotate-180" : undefined}
        />
      </Button>
      {expanded ? (
        <div className="mt-2 mb-1 flex flex-col gap-2">
          {resolved.map((thread) => (
            <ResolvedCard
              key={thread.id}
              thread={thread}
              now={now}
              onReopen={() => {
                onReopen(thread);
              }}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}

export function ColumnFooter({
  outdated,
  resolved,
  now,
  onReopen,
  children,
  ref,
}: ColumnFooterProps) {
  if (outdated.length === 0 && resolved.length === 0) return null;
  return (
    <div
      ref={ref}
      className="sticky bottom-0 z-10 mt-auto flex max-h-[46dvh] flex-col overflow-y-auto border-t bg-background py-3 pr-3"
    >
      {outdated.length > 0 ? (
        <section aria-label="Outdated comments" className="mb-3">
          <div className="flex items-baseline gap-1.5 pl-1 text-note-muted">
            <span className="font-medium">Outdated</span>
            <span className="tabular-nums">{outdated.length}</span>
          </div>
          <div className="mt-2.5 flex flex-col gap-2">
            {outdated.map(children)}
          </div>
        </section>
      ) : null}
      {resolved.length > 0 ? (
        <ResolvedGroup resolved={resolved} now={now} onReopen={onReopen} />
      ) : null}
    </div>
  );
}
