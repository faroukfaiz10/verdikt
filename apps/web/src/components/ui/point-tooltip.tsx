import { Popover as PopoverPrimitive } from "radix-ui";
import * as React from "react";

import { tooltipSurfaceVariants } from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";

type PointTooltipProps = {
  anchor: Element | null;
  children: React.ReactNode;
};

const DESCRIBED_BY = "aria-describedby";

function othersOf(anchor: Element, id: string): string[] {
  return (anchor.getAttribute(DESCRIBED_BY) ?? "")
    .split(/\s+/)
    .filter((known) => known !== "" && known !== id);
}

function describe(anchor: Element, id: string): void {
  anchor.setAttribute(DESCRIBED_BY, [...othersOf(anchor, id), id].join(" "));
}

function undescribe(anchor: Element, id: string): void {
  const others = othersOf(anchor, id);
  if (others.length === 0) anchor.removeAttribute(DESCRIBED_BY);
  else anchor.setAttribute(DESCRIBED_BY, others.join(" "));
}

function PointTooltip({ anchor, children }: PointTooltipProps) {
  const id = React.useId();
  const virtualRef = React.useRef<Element | null>(null);

  React.useLayoutEffect(() => {
    virtualRef.current = anchor;
    if (anchor === null) return;
    describe(anchor, id);
    return () => {
      undescribe(anchor, id);
    };
  }, [anchor, id]);

  if (anchor === null) return null;
  return (
    <PopoverPrimitive.Root open>
      <PopoverPrimitive.Anchor virtualRef={virtualRef} />
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          id={id}
          role="tooltip"
          data-slot="tooltip-content"
          side="top"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
          }}
          className={cn(
            tooltipSurfaceVariants({ layout: "stacked" }),
            "pointer-events-none animate-in fade-in-0 zoom-in-95",
          )}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { PointTooltip };
