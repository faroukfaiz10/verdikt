import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";

import { cn } from "~/lib/cn";

const segmentedControlVariants = cva("flex rounded-md p-0.5", {
  variants: {
    size: {
      icon: "border",
      label: "bg-muted",
    },
  },
  defaultVariants: { size: "icon" },
});

const segmentedControlItemVariants = cva(
  "flex cursor-pointer items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
  {
    variants: {
      size: {
        icon: "size-6 rounded-sm aria-[current=page]:bg-accent aria-[current=page]:text-foreground",
        label:
          "h-6 rounded-[5px] px-2 text-command transition-colors duration-75 aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-xs dark:aria-[current=page]:bg-accent",
      },
    },
    defaultVariants: { size: "icon" },
  },
);

function SegmentedControl({
  className,
  size,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof segmentedControlVariants>) {
  return (
    <div
      role="group"
      data-slot="segmented-control"
      className={cn(segmentedControlVariants({ size }), className)}
      {...props}
    />
  );
}

function SegmentedControlItem({
  className,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof segmentedControlItemVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="segmented-control-item"
      className={cn(segmentedControlItemVariants({ size }), className)}
      {...props}
    />
  );
}

export { SegmentedControl, SegmentedControlItem };
