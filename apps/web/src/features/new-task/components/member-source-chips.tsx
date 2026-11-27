import { Lock } from "lucide-react";

import { MemberAvatar } from "~/components/member-avatar";
import { Badge } from "~/components/ui/badge";
import { formatCount } from "~/lib/count";

type MemberSourceChipsProps = {
  memberName: string;
  taskTitle: string;
  documentCount: number;
};

function documentsIn(count: number): string {
  return `${formatCount(count)} ${count === 1 ? "document" : "documents"} in`;
}

export function MemberSourceChips({
  memberName,
  taskTitle,
  documentCount,
}: MemberSourceChipsProps) {
  return (
    <>
      <Badge variant="source">
        <MemberAvatar name={memberName} size="xs" />
        <span className="truncate">{taskTitle}</span>
      </Badge>
      <Badge variant="tag">
        <Lock aria-hidden="true" />
        Read only
      </Badge>
      <span className="ml-auto text-detail-muted">
        {documentsIn(documentCount)}{" "}
        <span className="font-mono">.verdikt/shared/</span>
      </span>
    </>
  );
}
