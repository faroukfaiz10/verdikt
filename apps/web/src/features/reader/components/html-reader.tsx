import { useEffect, useEffectEvent, useRef } from "react";

import {
  NO_RESULT,
  useFind,
} from "~/features/reader/components/find/find-context";
import type {
  FromFrame,
  ToFrame,
} from "~/features/reader/lib/html/frame-agent";
import { withFrameAgent } from "~/features/reader/lib/html/frame-document";
import { htmlScroll } from "~/features/reader/stores/html-scroll";
import { documentFrameUrl } from "~/lib/host";

type HtmlReaderProps = {
  title: string;
  tabKey: string;
  html: string;
  fingerprint: string;
  shown: boolean;
};

const FAR = 10_000_000;

function offset(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.min(Math.max(value, 0), FAR));
}

function fromFrame(data: unknown): FromFrame | null {
  if (typeof data !== "object" || data === null || !("type" in data)) {
    return null;
  }
  if (data.type === "loaded") {
    return { type: "loaded" };
  }
  if (data.type === "scrolled" && "x" in data && "y" in data) {
    const x = offset(data.x);
    const y = offset(data.y);
    return x === null || y === null ? null : { type: "scrolled", x, y };
  }
  if (data.type === "key" && "key" in data && data.key === "Escape") {
    return { type: "key", key: "Escape" };
  }
  if (
    data.type === "found" &&
    "total" in data &&
    typeof data.total === "number" &&
    "current" in data &&
    typeof data.current === "number"
  ) {
    return { type: "found", total: data.total, current: data.current };
  }
  return null;
}

function isReady(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    data.type === "ready"
  );
}

export function HtmlReader({
  title,
  tabKey,
  html,
  fingerprint,
  shown,
}: HtmlReaderProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const loaded = useRef(false);
  const { active, query, move, report, close } = useFind();
  const handled = useRef(move.count);

  const tell = useEffectEvent((asked: string, step: ToFrame["move"]) => {
    frame.current?.contentWindow?.postMessage(
      { type: "find", query: asked, move: step } satisfies ToFrame,
      "*",
    );
  });

  const leave = useEffectEvent(() => {
    if (active) {
      close();
      return;
    }
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
  });

  const documentToSend = useEffectEvent(() =>
    withFrameAgent(html, htmlScroll.recall({ key: tabKey, fingerprint })),
  );

  const arrived = useEffectEvent((message: FromFrame) => {
    switch (message.type) {
      case "loaded": {
        loaded.current = true;
        if (active) tell(query, 0);
        break;
      }
      case "scrolled": {
        htmlScroll.remember(
          { key: tabKey, fingerprint },
          {
            x: message.x,
            y: message.y,
          },
        );
        break;
      }
      case "found": {
        report({
          current: message.current,
          total: message.total,
          pending: false,
        });
        break;
      }
      case "key": {
        leave();
        break;
      }
    }
  });

  useEffect(() => {
    loaded.current = false;
    if (!shown) return;
    const sent = new WeakSet<Window>();
    const onMessage = (event: MessageEvent) => {
      const target = frame.current?.contentWindow ?? null;
      if (target === null || event.source !== target) return;
      if (isReady(event.data)) {
        if (sent.has(target)) return;
        sent.add(target);
        target.postMessage({ type: "document", html: documentToSend() }, "*");
        return;
      }
      const message = fromFrame(event.data);
      if (message !== null) arrived(message);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
    };
  }, [shown]);

  const sync = useEffectEvent(
    (state: { active: boolean; query: string; count: number }) => {
      const moved = state.count !== handled.current;
      handled.current = state.count;
      if (!state.active) {
        if (loaded.current) tell("", 0);
        report(NO_RESULT);
        return;
      }
      if (loaded.current) tell(state.query, moved ? move.step : 0);
    },
  );

  useEffect(() => {
    sync({ active, query, count: move.count });
  }, [active, query, move.count]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-muted/40">
      {shown && (
        <iframe
          key={fingerprint}
          ref={frame}
          title={title}
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          src={documentFrameUrl ?? undefined}
          className="min-h-0 w-full flex-1 border-0 bg-report-canvas"
        />
      )}
    </div>
  );
}
