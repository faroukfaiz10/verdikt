import type { ShortcutId } from "@repo/sdk/electron-bridge";
import { useEffect, useEffectEvent } from "react";

import { onShortcut } from "~/lib/host";

export function useShortcut(
  id: ShortcutId,
  handler: (index: number) => void,
): void {
  const fire = useEffectEvent(handler);
  useEffect(
    () =>
      onShortcut((fired) => {
        if (fired.id === id) {
          fire(fired.index);
        }
      }),
    [id],
  );
}
