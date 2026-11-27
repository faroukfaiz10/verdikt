import { Lock } from "lucide-react";

import { Badge } from "~/components/ui/badge";

export function ReadOnlyBadge() {
  return (
    <Badge variant="hint">
      <Lock aria-hidden="true" />
      Read only
    </Badge>
  );
}
