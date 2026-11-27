import { createContext, use, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type HeaderSlotName = "title" | "actions";

type Slots = Record<HeaderSlotName, HTMLElement | null>;

type HeaderSlotValue = {
  slots: Slots;
  setSlots: React.Dispatch<React.SetStateAction<Slots>>;
};

const NO_SLOTS: Slots = { title: null, actions: null };

const HeaderSlotContext = createContext<HeaderSlotValue | null>(null);

export function HeaderSlotProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [slots, setSlots] = useState<Slots>(NO_SLOTS);

  return (
    <HeaderSlotContext value={{ slots, setSlots }}>
      {children}
    </HeaderSlotContext>
  );
}

export function HeaderSlot({ name }: { name: HeaderSlotName }) {
  const setSlots = use(HeaderSlotContext)?.setSlots;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (setSlots === undefined || element === null) {
      return undefined;
    }
    setSlots((current) => ({ ...current, [name]: element }));
    return () => {
      setSlots((current) =>
        current[name] === element ? { ...current, [name]: null } : current,
      );
    };
  }, [setSlots, name]);

  return <div ref={ref} className="contents" />;
}

export function HeaderPortal({
  slot,
  children,
}: {
  slot: HeaderSlotName;
  children: React.ReactNode;
}) {
  const element = use(HeaderSlotContext)?.slots[slot] ?? null;

  return element === null ? null : createPortal(children, element);
}
