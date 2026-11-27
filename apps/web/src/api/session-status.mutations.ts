import type { MarkSessionUnreadInput, ViewSessionInput } from "@repo/sdk";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { orpc } from "~/lib/host";

async function sendView(input: ViewSessionInput): Promise<boolean> {
  try {
    await orpc.session.view.call(input);
    return true;
  } catch (error) {
    console.error("Verdikt could not say which session it shows.", error);
    return false;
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
    latest.current += 1;
    const sent = latest.current;
    void sendView(input).then((accepted) => {
      if (!accepted && latest.current === sent) {
        void sendView(input);
      }
    });
  };
}

export function useMarkSessionUnread() {
  return useMutation({
    mutationKey: orpc.session.markUnread.mutationKey(),
    mutationFn: (input: MarkSessionUnreadInput) =>
      orpc.session.markUnread.call(input),
  });
}
