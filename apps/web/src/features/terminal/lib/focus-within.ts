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

export function isTypingOutside(container: HTMLElement): boolean {
  const active = container.ownerDocument.activeElement;
  return (
    (active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement) &&
    !container.contains(active) &&
    active.closest(".xterm") === null
  );
}
