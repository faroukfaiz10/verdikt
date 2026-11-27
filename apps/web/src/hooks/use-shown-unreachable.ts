import type { ServerLink } from "@repo/sdk";
import { useEffect, useState } from "react";

const UNREACHABLE_GRACE_MS = 2000;

export function useShownUnreachable(link: ServerLink | null): boolean {
  const [previous, setPrevious] = useState(link);
  const [delayOver, setDelayOver] = useState(link === "unreachable");

  if (previous !== link) {
    setPrevious(link);
    setDelayOver(previous === null && link === "unreachable");
  }

  useEffect(() => {
    if (link !== "unreachable") {
      return undefined;
    }
    const timer = setTimeout(() => {
      setDelayOver(true);
    }, UNREACHABLE_GRACE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [link]);

  return link === "unreachable" && delayOver;
}
