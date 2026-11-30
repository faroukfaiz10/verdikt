import type * as React from "react";

import { cn } from "~/lib/cn";

function Stage({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stage"
      className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto", className)}
      {...props}
    >
      <div data-slot="stage-content" className="my-auto w-full shrink-0 py-10">
        {children}
      </div>
    </div>
  );
}

export { Stage };
