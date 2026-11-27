import { MessageSquarePlus } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import * as React from "react";

import { Button } from "~/components/ui/button";

type BubbleAnchor = {
  rect: () => DOMRect;
  context: Element;
};

type SelectionBubbleProps = {
  anchor: BubbleAnchor | null;
  onPress: () => void;
  children: React.ReactNode;
};

type VirtualAnchor = {
  getBoundingClientRect: () => DOMRect;
  contextElement: Element;
};

function SelectionBubble({ anchor, onPress, children }: SelectionBubbleProps) {
  const virtualRef = React.useRef<VirtualAnchor | null>(null);

  React.useLayoutEffect(() => {
    virtualRef.current =
      anchor === null
        ? null
        : {
            getBoundingClientRect: anchor.rect,
            contextElement: anchor.context,
          };
  }, [anchor]);

  if (anchor === null) return null;
  return (
    <PopoverPrimitive.Root open>
      <PopoverPrimitive.Anchor virtualRef={virtualRef} />
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          data-slot="selection-bubble"
          side="top"
          sideOffset={6}
          collisionPadding={8}
          hideWhenDetached
          onOpenAutoFocus={(event) => {
            event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
          }}
          className="z-50"
        >
          <Button
            className="bg-foreground text-background shadow-lg hover:bg-foreground/90"
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={onPress}
          >
            <MessageSquarePlus data-icon="inline-start" />
            {children}
          </Button>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export { type BubbleAnchor, SelectionBubble };
