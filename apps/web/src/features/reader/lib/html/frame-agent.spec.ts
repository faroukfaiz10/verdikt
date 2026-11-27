import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type FromFrame,
  frameAgent,
  type ToFrame,
} from "~/features/reader/lib/html/frame-agent";

let told: FromFrame[] = [];
let listening: [string, EventListenerOrEventListenerObject][] = [];

function search(query: string, move: ToFrame["move"] = 0): void {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: { type: "find", query, move } satisfies ToFrame,
      source: window,
    }),
  );
}

function lastFound(): { total: number; current: number } {
  const found = told.filter((message) => message.type === "found").at(-1);
  if (found?.type !== "found") throw new Error("nothing found yet");
  return { total: found.total, current: found.current };
}

beforeEach(() => {
  told = [];
  document.body.innerHTML =
    "<h1>Redis vs memory</h1><p>Use <b>Re</b>dis for the shared limit.</p><div>one</div><div>redis</div><script>redis</script>";
  vi.spyOn(window, "postMessage").mockImplementation((message: unknown) => {
    told.push(message as FromFrame);
  });
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: () => null,
  });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ bottom: 10 }),
  });
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      listening.push([type, listener]);
      add(type, listener);
    },
  );
  frameAgent();
});

afterEach(() => {
  for (const [type, listener] of listening) {
    window.removeEventListener(type, listener);
  }
  listening = [];
  vi.restoreAllMocks();
});

function clicked(id: string): boolean {
  return !document
    .getElementById(id)
    ?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
}

describe("frameAgent", () => {
  it("says it is loaded", () => {
    expect(told).toContainEqual({ type: "loaded" });
  });

  it("counts every match of the page, one cut by an element included, and starts at the first", () => {
    search("redis");

    expect(lastFound()).toEqual({ total: 3, current: 1 });
  });

  it("moves to the next and the previous match, and wraps", () => {
    search("redis");
    search("redis", 1);
    expect(lastFound().current).toBe(2);
    search("redis", 1);
    search("redis", 1);
    expect(lastFound().current).toBe(1);
    search("redis", -1);
    expect(lastFound().current).toBe(3);
  });

  it("finds nothing for an unknown word and for an empty query", () => {
    search("nowhere");
    expect(lastFound()).toEqual({ total: 0, current: 0 });
    search("");
    expect(lastFound()).toEqual({ total: 0, current: 0 });
  });

  it("ignores a message that does not come from its parent", () => {
    window.dispatchEvent(
      new MessageEvent("message", {
        data: { type: "find", query: "redis", move: 0 },
        source: null,
      }),
    );

    expect(told.filter((message) => message.type === "found")).toEqual([]);
  });

  it("relays Escape to the page", () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));

    expect(told).toContainEqual({ type: "key", key: "Escape" });
  });

  it("keeps a link to the web from navigating the frame, and lets an anchor of the page scroll", () => {
    document.body.innerHTML =
      '<a id="web" href="https://example.com/">web</a><a id="here" href="#end">here</a><p id="end">end</p>';
    expect(clicked("web")).toBe(true);
    expect(clicked("here")).toBe(false);
  });
});

function agentFrom(point: { x: number; y: number } | null): void {
  for (const [type, listener] of listening) {
    window.removeEventListener(type, listener);
  }
  listening = [];
  told = [];
  frameAgent(point);
}

function scrolledMessages(): FromFrame[] {
  return told.filter((message) => message.type === "scrolled");
}

describe("frameAgent scroll", () => {
  const page = document.documentElement;
  let frames: (() => void)[] = [];
  let resized: (() => void)[] = [];
  let scrollTo = vi.fn();

  function measure(height: number): void {
    for (const [name, value] of [
      ["scrollHeight", height],
      ["clientHeight", 800],
      ["scrollWidth", 1000],
      ["clientWidth", 1000],
    ] as const) {
      Object.defineProperty(page, name, { configurable: true, value });
    }
  }

  beforeEach(() => {
    frames = [];
    resized = [];
    scrollTo = vi.fn();
    measure(800);
    Object.defineProperty(page, "scrollTo", {
      configurable: true,
      value: scrollTo,
    });
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
      frames.push(run);
      return frames.length;
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(run: () => void) {
          resized.push(run);
        }
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    for (const name of [
      "scrollHeight",
      "clientHeight",
      "scrollWidth",
      "clientWidth",
      "scrollTo",
    ]) {
      Reflect.deleteProperty(page, name);
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reports the scroll position once per frame, and nothing at rest", () => {
    agentFrom(null);
    expect(frames).toHaveLength(0);
    page.scrollTop = 120;
    page.scrollLeft = 4;
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(1);
    frames[0]?.();

    expect(scrolledMessages()).toEqual([{ type: "scrolled", x: 4, y: 120 }]);
  });

  it("goes to the saved position as soon as the page is long enough, and then stops watching", () => {
    measure(3000);
    agentFrom({ x: 0, y: 1500 });

    expect(scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 1500,
      behavior: "instant",
    });
    scrollTo.mockClear();
    resized[0]?.();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("waits for a report that builds its content late, and reports nothing meanwhile", () => {
    agentFrom({ x: 0, y: 1500 });
    window.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(0);
    expect(scrollTo).not.toHaveBeenCalled();

    measure(3000);
    resized[0]?.();

    expect(scrollTo).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event("scroll"));
    expect(frames).toHaveLength(1);
  });

  it("never fights the reader: a wheel turn ends the restore", () => {
    agentFrom({ x: 0, y: 1500 });
    window.dispatchEvent(new Event("wheel"));
    measure(3000);
    resized[0]?.();

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("gives up after a few seconds and goes as far as the page allows", () => {
    vi.useFakeTimers();
    agentFrom({ x: 0, y: 1500 });
    vi.advanceTimersByTime(3001);

    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
