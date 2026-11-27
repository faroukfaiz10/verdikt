import { cva, type VariantProps } from "class-variance-authority";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import * as React from "react";

import { cn } from "~/lib/cn";

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("grid gap-3", className)}
      {...props}
    />
  );
}

const radioGroupItemVariants = cva(
  "group/radio cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "size-3.5 shrink-0 rounded-full",
        card: "flex min-w-0 flex-col rounded-lg border p-1.5 text-left hover:border-foreground/20 data-[state=checked]:border-ring data-[state=checked]:ring-1 data-[state=checked]:ring-ring",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

function RadioGroupMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="radio-group-mark"
      className={cn(
        "flex size-3.5 shrink-0 items-center justify-center rounded-full border border-input group-data-[state=checked]/radio:border-primary group-data-[state=checked]/radio:bg-primary",
        className,
      )}
    >
      <span className="hidden size-1.5 rounded-full bg-primary-foreground group-data-[state=checked]/radio:block" />
    </span>
  );
}

function RadioGroupItem({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item> &
  VariantProps<typeof radioGroupItemVariants>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      data-variant={variant}
      className={cn(radioGroupItemVariants({ variant }), className)}
      {...props}
    >
      {children ?? <RadioGroupMark />}
    </RadioGroupPrimitive.Item>
  );
}

export { RadioGroup, RadioGroupItem, RadioGroupMark };
