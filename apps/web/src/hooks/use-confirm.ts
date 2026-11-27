import { useEffect, useEffectEvent } from "react";

import { hostPlatform } from "~/lib/host";
import { pressesShortcut } from "~/lib/shortcut-keys";

export function useConfirm(onConfirm: () => void, active: boolean): void {
  const confirm = useEffectEvent(onConfirm);
  useEffect(() => {
    if (!active || hostPlatform === null) {
      return;
    }
    const platform = hostPlatform;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !pressesShortcut(event, { id: "confirm", platform })
      ) {
        return;
      }
      event.preventDefault();
      confirm();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active]);
}
