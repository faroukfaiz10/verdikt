import { EventEmitter } from "node:events";

import type { QuitDecision } from "@repo/sdk/electron-bridge";
import { beforeEach, describe, expect, it } from "vitest";

import { askBeforeClose } from "./window-close-guard.js";

class FakeWindow extends EventEmitter {
  public closed = false;

  public close(): void {
    let prevented = false;
    this.emit("close", {
      preventDefault: () => {
        prevented = true;
      },
    });
    if (!prevented) {
      this.closed = true;
    }
  }

  public isDestroyed(): boolean {
    return this.closed;
  }
}

describe("askBeforeClose", () => {
  let window: FakeWindow;
  let questions: PromiseWithResolvers<QuitDecision>[];
  let quitting: boolean;

  beforeEach(() => {
    window = new FakeWindow();
    questions = [];
    quitting = false;
    askBeforeClose(window, {
      ask: () => {
        const question = Promise.withResolvers<QuitDecision>();
        questions.push(question);
        return question.promise;
      },
      isQuitting: () => quitting,
    });
  });

  async function answer(decision: QuitDecision): Promise<void> {
    questions.at(-1)?.resolve(decision);
    await Promise.resolve();
  }

  it("holds a window that closes until the page has answered", () => {
    window.close();

    expect(window.closed).toBe(false);
    expect(questions).toHaveLength(1);
  });

  it("closes the window once the answer is to go on, without asking again", async () => {
    window.close();
    await answer("quit");

    expect(window.closed).toBe(true);
    expect(questions).toHaveLength(1);
  });

  it("keeps the window on keep, and asks again the next time it closes", async () => {
    window.close();
    await answer("keep");
    expect(window.closed).toBe(false);

    window.close();
    expect(questions).toHaveLength(2);
    await answer("quit");

    expect(window.closed).toBe(true);
  });

  it("asks once while a question waits, however often the window closes", async () => {
    window.close();
    window.close();
    expect(questions).toHaveLength(1);
    await answer("quit");

    expect(window.closed).toBe(true);
  });

  it("lets the window close unasked while the app quits", () => {
    quitting = true;

    window.close();

    expect(window.closed).toBe(true);
    expect(questions).toHaveLength(0);
  });

  it("leaves alone a window destroyed before the answer came", async () => {
    window.close();
    window.closed = true;
    let closedAgain = false;
    window.close = () => {
      closedAgain = true;
    };
    await answer("quit");

    expect(closedAgain).toBe(false);
  });
});
