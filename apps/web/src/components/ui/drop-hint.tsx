import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "~/lib/cn";

const dropHintVariants = cva(
  "group/drop-hint pointer-events-none absolute inset-1.5 flex animate-in flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-brand/60 text-center fade-in-0",
  {
    variants: {
      tone: {
        card: "bg-card/90",
        page: "z-10 gap-2 bg-background/90 backdrop-blur-[2px]",
      },
    },
  },
);

type DropHintProps = React.ComponentProps<"div"> &
  Required<VariantProps<typeof dropHintVariants>> & {
    icon?: LucideIcon;
    title: string;
    detail: string;
  };

function DropHint({
  icon: Icon,
  title,
  detail,
  tone,
  className,
  ...props
}: DropHintProps) {
  return (
    <div
      data-slot="drop-hint"
      data-tone={tone}
      className={cn(dropHintVariants({ tone }), className)}
      {...props}
    >
      {Icon !== undefined && (
        <Icon aria-hidden="true" className="size-5 text-brand" />
      )}
      <span className="text-item-title">{title}</span>
      <span className="text-note-muted group-data-[tone=page]/drop-hint:max-w-55">
        {detail}
      </span>
    </div>
  );
}

export { DropHint };
