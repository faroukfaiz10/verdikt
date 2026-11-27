import type { Logger } from "@repo/logging/logger";
import {
  SHORTCUT_MESSAGE,
  type ShortcutFired,
  TERMINAL_FOCUS_MESSAGE,
} from "@repo/sdk/electron-bridge";
import { ipcMain, type IpcMainEvent } from "electron";

import { isTrustedSender } from "./ipc-sender.js";
import { type KeyInput, matchShortcut } from "./shortcut-matcher.js";

export type ShortcutBrokerOptions = {
  logger: Pick<Logger, "warn">;
  platform: NodeJS.Platform;
  isTrustedOrigin(origin: string): boolean;
};

type InputEvent = { preventDefault(): void };

export type ShortcutContents = {
  on(
    event: "before-input-event",
    listener: (event: InputEvent, input: KeyInput) => void,
  ): unknown;
  on(event: "did-navigate", listener: () => void): unknown;
  on(event: "render-process-gone", listener: () => void): unknown;
  on(event: "destroyed", listener: () => void): unknown;
  send(channel: typeof SHORTCUT_MESSAGE, fired: ShortcutFired): void;
};

export class ShortcutBroker {
  private readonly terminalFocused = new Set<ShortcutContents>();

  public constructor(private readonly options: ShortcutBrokerOptions) {}

  public listen(): void {
    ipcMain.on(TERMINAL_FOCUS_MESSAGE, (event, focused: unknown) => {
      this.onTerminalFocus(event, focused);
    });
  }

  public attach(contents: ShortcutContents): void {
    const held = new Set<string>();
    const forget = (): void => {
      this.terminalFocused.delete(contents);
      held.clear();
    };
    contents.on("did-navigate", forget);
    contents.on("render-process-gone", forget);
    contents.on("destroyed", forget);
    contents.on("before-input-event", (event, input) => {
      this.onInput({ contents, held, event, input });
    });
  }

  private onTerminalFocus(event: IpcMainEvent, focused: unknown): void {
    const trusted = isTrustedSender(event, {
      request: "terminal focus report",
      logger: this.options.logger,
      isTrustedOrigin: (origin) => this.options.isTrustedOrigin(origin),
    });
    if (!trusted) {
      return;
    }
    if (focused === true) {
      this.terminalFocused.add(event.sender);
    } else {
      this.terminalFocused.delete(event.sender);
    }
  }

  private onInput({
    contents,
    held,
    event,
    input,
  }: {
    contents: ShortcutContents;
    held: Set<string>;
    event: InputEvent;
    input: KeyInput;
  }): void {
    if (input.isComposing) {
      return;
    }
    if (input.type === "keyUp") {
      if (held.delete(input.code)) {
        event.preventDefault();
      }
      return;
    }
    const fired = this.firedBy(contents, input);
    if (fired === null) {
      held.delete(input.code);
      return;
    }
    event.preventDefault();
    held.add(input.code);
    if (!input.isAutoRepeat) {
      contents.send(SHORTCUT_MESSAGE, fired);
    }
  }

  private firedBy(
    contents: ShortcutContents,
    input: KeyInput,
  ): ShortcutFired | null {
    const found = matchShortcut(input, this.options.platform);
    if (found === null) {
      return null;
    }
    const { shortcut, index } = found;
    if (shortcut.route !== "main" || !shortcut.acts) {
      return null;
    }
    if (!shortcut.inTerminal && this.terminalFocused.has(contents)) {
      return null;
    }
    return { id: shortcut.id, index };
  }
}
