import { createContext, use, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type SetSlot = React.Dispatch<React.SetStateAction<HTMLElement | null>>;

type BannerSlotValue = { slot: HTMLElement | null; setSlot: SetSlot };

const BannerSlotContext = createContext<BannerSlotValue | null>(null);

export function BannerSlotProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  return (
    <BannerSlotContext value={{ slot, setSlot }}>{children}</BannerSlotContext>
  );
}

export function BannerSlot() {
  const setSlot = use(BannerSlotContext)?.setSlot;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (setSlot === undefined || element === null) {
      return undefined;
    }
    setSlot(element);
    return () => {
      setSlot((current) => (current === element ? null : current));
    };
  }, [setSlot]);

  return <div ref={ref} className="contents" />;
}

export function BannerPortal({ children }: { children: React.ReactNode }) {
  const slot = use(BannerSlotContext)?.slot ?? null;

  if (slot === null) {
    return (
      <div className="fixed inset-x-0 top-11 z-40 bg-background">
        {children}
      </div>
    );
  }
  return createPortal(children, slot);
}
