import { Archive } from "lucide-react";

import { MemberAvatar } from "~/components/member-avatar";
import { ReadOnlyBadge } from "~/components/read-only-badge";
import { Badge } from "~/components/ui/badge";

export function MemberOwner({
  name,
  archived = false,
}: {
  name: string;
  archived?: boolean;
}) {
  return (
    <div className="mb-4 flex items-center gap-2 text-row">
      <MemberAvatar name={name} size="sm" />
      <span className="font-medium">{name}</span>
      <ReadOnlyBadge />
      {archived && (
        <Badge variant="hint">
          <Archive aria-hidden="true" />
          Archived
        </Badge>
      )}
    </div>
  );
}
