import type { ShortcutId } from "@repo/sdk/electron-bridge";
import type { KeyboardEvent } from "react";

import { hostPlatform } from "~/lib/host";
import { pressesShortcut } from "~/lib/shortcut-keys";

export function pressesRowShortcut(
  event: KeyboardEvent,
  id: ShortcutId,
): boolean {
  return (
    hostPlatform !== null &&
    !event.repeat &&
    !event.nativeEvent.isComposing &&
    pressesShortcut(event.nativeEvent, { id, platform: hostPlatform })
  );
}
