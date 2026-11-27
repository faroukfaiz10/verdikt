import { Tooltip as TooltipPrimitive } from "radix-ui";
import * as React from "react";

import {
  type TooltipEntry,
  type TooltipHostProps,
  tooltipSurfaceVariants,
  type TriggerState,
} from "~/components/ui/tooltip";
import { cn } from "~/lib/cn";

function TooltipHost({ registry, ...props }: TooltipHostProps) {
  const entries = React.useSyncExternalStore(
    registry.subscribe,
    registry.current,
  );

  return (
    <TooltipPrimitive.Provider data-slot="tooltip-provider" {...props}>
      {entries.map(hostedTooltip)}
    </TooltipPrimitive.Provider>
  );
}

const hosted = new WeakMap<TooltipEntry, React.ReactElement>();

function hostedTooltip(entry: TooltipEntry): React.ReactElement {
  const known = hosted.get(entry);
  if (known !== undefined) {
    return known;
  }
  const created = <HostedTooltip key={entry.id} entry={entry} />;
  hosted.set(entry, created);
  return created;
}

function HostedTooltip({ entry }: { entry: TooltipEntry }) {
  const { root, trigger, content } = React.useSyncExternalStore(
    entry.subscribeView,
    entry.currentView,
  );

  if (trigger === null || content === null) {
    return null;
  }
  const { className, sideOffset = 6, ...contentProps } = content;
  return (
    <TooltipPrimitive.Root data-slot="tooltip" {...root}>
      <TooltipPrimitive.Trigger asChild>
        <TriggerBridge entry={entry} trigger={trigger} />
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip-content"
          sideOffset={sideOffset}
          className={cn(
            tooltipSurfaceVariants({ layout: "inline" }),
            "origin-(--radix-tooltip-content-transform-origin) has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className,
          )}
          {...contentProps}
        >
          <span
            data-slot="tooltip-children"
            className="contents"
            ref={(slot) => {
              entry.setSlot(slot);
            }}
          />
          <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

type TriggerBridgeProps = TriggerState & {
  entry: TooltipEntry;
  trigger: HTMLElement;
  ref?: React.Ref<HTMLElement>;
  [handler: `on${string}`]: unknown;
};

function TriggerBridge({
  entry,
  trigger,
  ref,
  "aria-describedby": describedBy,
  "data-state": state,
  ...handlers
}: TriggerBridgeProps) {
  React.useImperativeHandle(ref, () => trigger, [trigger]);
  React.useLayoutEffect(() => {
    entry.connect(handlers, {
      "aria-describedby": describedBy,
      "data-state": state,
    });
  });
  React.useLayoutEffect(
    () => () => {
      entry.disconnect();
    },
    [entry],
  );

  return null;
}

export { TooltipHost };
