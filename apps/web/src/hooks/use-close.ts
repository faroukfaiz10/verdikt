import { useEffect, useEffectEvent } from "react";

import { hostPlatform } from "~/lib/host";
import { pressesShortcut } from "~/lib/shortcut-keys";

type CloseOptions = { layer?: boolean };

export function useClose(
  onClose: (event: KeyboardEvent) => void,
  options: CloseOptions = {},
): void {
  const close = useEffectEvent(onClose);
  const target = options.layer === true ? "document" : "window";
  useEffect(() => {
    if (hostPlatform === null) {
      return;
    }
    const platform = hostPlatform;
    const listener = target === "document" ? document : window;
    const onKeyDown = (event: Event): void => {
      if (
        !(event instanceof KeyboardEvent) ||
        event.defaultPrevented ||
        event.isComposing ||
        !pressesShortcut(event, { id: "close", platform })
      ) {
        return;
      }
      close(event);
    };
    listener.addEventListener("keydown", onKeyDown);
    return () => {
      listener.removeEventListener("keydown", onKeyDown);
    };
  }, [target]);
}
