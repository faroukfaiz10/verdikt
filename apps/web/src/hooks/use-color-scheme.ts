import { useSyncExternalStore } from "react";

export type ColorScheme = "light" | "dark";

export function schemeOfPage(): ColorScheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function lightScheme(): ColorScheme {
  return "light";
}

function watchScheme(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => {
    observer.disconnect();
  };
}

export function useColorScheme(): ColorScheme {
  return useSyncExternalStore(watchScheme, schemeOfPage, lightScheme);
}
