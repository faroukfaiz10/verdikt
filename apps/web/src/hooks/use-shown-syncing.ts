import { useEffect, useState } from "react";

const SYNCING_SHOWN_AT_LEAST_MS = 400;

export function useShownSyncing(syncing: boolean): boolean {
  const [previous, setPrevious] = useState(syncing);
  const [minimumOver, setMinimumOver] = useState(!syncing);

  if (previous !== syncing) {
    setPrevious(syncing);
    if (syncing) {
      setMinimumOver(false);
    }
  }

  useEffect(() => {
    if (minimumOver) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setMinimumOver(true);
    }, SYNCING_SHOWN_AT_LEAST_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [minimumOver]);

  return syncing || !minimumOver;
}
