export function reportFocusWithin(
  container: HTMLElement,
  report: (focused: boolean) => void,
): () => void {
  let focused = false;
  const focusIn = (): void => {
    focused = true;
    report(true);
  };
  const focusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !container.contains(next)) {
      focused = false;
      report(false);
    }
  };
  container.addEventListener("focusin", focusIn);
  container.addEventListener("focusout", focusOut);
  return () => {
    container.removeEventListener("focusin", focusIn);
    container.removeEventListener("focusout", focusOut);
    if (focused) {
      report(false);
    }
  };
}

export function keepsFocusOutside(container: HTMLElement): boolean {
  const active = container.ownerDocument.activeElement;
  if (!(active instanceof HTMLElement) || container.contains(active)) {
    return false;
  }
  if (active.closest('[role="menu"]') !== null) {
    return true;
  }
  return (
    (active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement) &&
    active.closest(".xterm") === null
  );
}
