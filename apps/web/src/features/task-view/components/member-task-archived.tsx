import { Archive } from "lucide-react";

import { Card, CardContent } from "~/components/ui/card";

export function MemberTaskArchived({ firstName }: { firstName: string }) {
  return (
    <Card edge="border">
      <CardContent>
        <p role="status" className="flex items-start gap-1.5 text-row-muted">
          <Archive aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {firstName} archived this task. Its documents stay readable here for
          30 days.
        </p>
      </CardContent>
    </Card>
  );
}
