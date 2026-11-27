import { useEffect, useRef, useState } from "react";

type HeldFocus = {
  focused: boolean;
  onFocus: () => void;
  onBlur: () => void;
};

const CAPTURE = { capture: true } as const;

export function useHeldFocus(): HeldFocus {
  const [focused, setFocused] = useState(false);
  const pressed = useRef(false);
  const blurredInPress = useRef(false);
  useEffect(() => {
    if (!focused) return;
    const press = () => {
      pressed.current = true;
    };
    const release = () => {
      pressed.current = false;
      if (!blurredInPress.current) return;
      blurredInPress.current = false;
      setFocused(false);
    };
    document.addEventListener("pointerdown", press, CAPTURE);
    window.addEventListener("pointerup", release, CAPTURE);
    window.addEventListener("pointercancel", release, CAPTURE);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("pointerdown", press, CAPTURE);
      window.removeEventListener("pointerup", release, CAPTURE);
      window.removeEventListener("pointercancel", release, CAPTURE);
      window.removeEventListener("blur", release);
      pressed.current = false;
      blurredInPress.current = false;
    };
  }, [focused]);
  return {
    focused,
    onFocus: () => {
      blurredInPress.current = false;
      setFocused(true);
    },
    onBlur: () => {
      if (pressed.current) blurredInPress.current = true;
      else setFocused(false);
    },
  };
}
