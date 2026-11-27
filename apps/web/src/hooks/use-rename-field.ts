import { useEffect, useRef } from "react";

type RenameField = {
  renaming: boolean;
  onRename: (title: string) => void;
  onClose: () => void;
  owner?: React.RefObject<HTMLElement | null>;
  focusAfterEnter?: () => boolean;
};

type RenameFieldProps = {
  ref: React.RefObject<HTMLInputElement | null>;
  onBlur: React.FocusEventHandler<HTMLInputElement>;
  onKeyDown: React.KeyboardEventHandler<HTMLInputElement>;
};

export function useRenameField({
  renaming,
  onRename,
  onClose,
  owner,
  focusAfterEnter,
}: RenameField): RenameFieldProps {
  const ref = useRef<HTMLInputElement>(null);
  const closed = useRef(false);
  const opened = useRef<string | undefined>(undefined);
  const around = useRef<HTMLElement | null>(null);
  const keyClosed = useRef(false);

  useEffect(() => {
    if (!renaming) {
      if (keyClosed.current) {
        keyClosed.current = false;
        (owner?.current ?? around.current)?.focus({ preventScroll: true });
      }
      return;
    }
    closed.current = false;
    opened.current = ref.current?.value.trim();
    const field = ref.current;
    if (field === null) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [renaming, owner]);

  const close = (value: string | null): void => {
    if (closed.current) return;
    closed.current = true;
    const next = value?.trim() ?? "";
    if (next !== "" && next !== opened.current) onRename(next);
    onClose();
  };

  const closeByKey = (field: HTMLInputElement, value: string | null): void => {
    if (closed.current) return;
    around.current =
      field.parentElement?.closest<HTMLElement>("[tabindex]") ?? null;
    close(value);
    keyClosed.current = value === null || focusAfterEnter?.() !== true;
  };

  return {
    ref,
    onBlur: (event) => {
      close(event.currentTarget.value);
    },
    onKeyDown: (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        closeByKey(event.currentTarget, event.currentTarget.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeByKey(event.currentTarget, null);
      }
    },
  };
}
