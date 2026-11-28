import type { CommentThread } from "@repo/sdk";
import type { ReactNode } from "react";

type OutdatedSectionProps = {
  threads: readonly CommentThread[];
  children: (thread: CommentThread) => ReactNode;
};

export function OutdatedSection({ threads, children }: OutdatedSectionProps) {
  if (threads.length === 0) return null;
  return (
    <section aria-label="Outdated comments" className="mt-10 border-t pt-5">
      <div className="flex items-baseline gap-1.5 pl-1 text-detail-muted">
        <span className="font-medium">Outdated</span>
        <span className="tabular-nums">{threads.length}</span>
      </div>
      <div className="mt-2.5 flex max-w-md flex-col gap-2 *:[contain-intrinsic-size:auto_8rem] *:[content-visibility:auto]">
        {threads.map(children)}
      </div>
    </section>
  );
}
