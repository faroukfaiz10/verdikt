import type { MarkSessionUnreadInput, ViewSessionInput } from "@repo/sdk";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { orpc } from "~/lib/host";

const VIEW_ATTEMPTS = 2;
const held: { sessionId: string | null | undefined } = { sessionId: null };

async function sendView(input: ViewSessionInput): Promise<boolean> {
  try {
    await orpc.session.view.call(input);
    return true;
  } catch (error) {
    console.error("Verdikt could not say which session it shows.", error);
    return false;
  }
}

async function tellView(
  input: ViewSessionInput,
  latest: () => boolean,
): Promise<void> {
  held.sessionId = undefined;
  for (let attempt = 0; attempt < VIEW_ATTEMPTS; attempt += 1) {
    if (await sendView(input)) {
      if (latest()) {
        held.sessionId = input.sessionId;
      }
      return;
    }
    if (!latest()) {
      return;
    }
  }
}

export function useViewSession(): (input: ViewSessionInput) => void {
  const latest = useRef(0);
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [],
  );
  return (input) => {
    if (input.sessionId === null && held.sessionId === null) {
      return;
    }
    latest.current += 1;
    const sent = latest.current;
    void tellView(input, () => latest.current === sent);
  };
}

export function useMarkSessionUnread() {
  return useMutation({
    mutationKey: orpc.session.markUnread.mutationKey(),
    mutationFn: (input: MarkSessionUnreadInput) =>
      orpc.session.markUnread.call(input),
  });
}
