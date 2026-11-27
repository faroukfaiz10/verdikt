import type { CommentThread } from "@repo/sdk";
import { Check, RotateCcw } from "lucide-react";

import { MemberAvatar } from "~/components/member-avatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { formatAge } from "~/lib/age";

type ResolvedCardProps = {
  thread: CommentThread;
  now: Date;
  onReopen: () => void;
};

export function ResolvedCard({ thread, now, onReopen }: ResolvedCardProps) {
  const first = thread.comments[0];
  const name = first?.author.name ?? "Someone";
  return (
    <Card
      size="sm"
      role="article"
      aria-label={`Resolved thread on "${thread.anchor.exact}"`}
    >
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 px-0.5">
          <Badge variant="hint">
            <Check aria-hidden="true" />
            Resolved
          </Badge>
          <Button
            variant="ghost-muted"
            size="xs"
            className="-mr-0.5 ml-auto"
            aria-label={`Reopen the thread on "${thread.anchor.exact}"`}
            onClick={onReopen}
          >
            <RotateCcw aria-hidden="true" />
            Reopen
          </Button>
        </div>
        <p className="mx-0.5 line-clamp-2 border-l-2 border-border pl-2 text-row-muted">
          {thread.anchor.exact}
        </p>
        <div className="px-0.5">
          <div className="flex h-6 items-center gap-2">
            <MemberAvatar name={name} size="sm" />
            <span className="min-w-0 truncate text-row font-medium">
              {name}
            </span>
            <span className="shrink-0 text-detail-muted tabular-nums">
              {formatAge(new Date(thread.createdAt), now)}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-3 pl-7 text-body whitespace-pre-wrap">
            {first?.body}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
