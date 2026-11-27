import { cva } from "class-variance-authority";
import type { Tooltip as TooltipPrimitive } from "radix-ui";
import { Slot } from "radix-ui";
import * as React from "react";
import { createPortal } from "react-dom";

import { whenIdle } from "~/lib/when-idle";

const tooltipSurfaceVariants = cva(
  "z-50 rounded-md bg-foreground text-background",
  {
    variants: {
      layout: {
        inline:
          "inline-flex w-fit max-w-xs items-center gap-1.5 px-2 py-1 text-xs",
        stacked:
          "flex w-max max-w-[min(560px,90vw)] flex-col gap-0.5 px-2.5 py-1.5 text-[12px] leading-[17px]",
      },
    },
  },
);

type TriggerHandler = (event: React.SyntheticEvent<HTMLElement>) => void;

type TriggerHandlers = Readonly<Record<string, TriggerHandler>>;

type TriggerState = {
  "aria-describedby"?: string | undefined;
  "data-state"?: string | undefined;
};

type TriggerView = TriggerState & { events: readonly string[] };

type TooltipRootProps = Omit<
  React.ComponentProps<typeof TooltipPrimitive.Root>,
  "children"
>;

type TooltipContentProps = React.ComponentProps<
  typeof TooltipPrimitive.Content
>;

type HostedContentProps = Omit<TooltipContentProps, "children">;

type TooltipView = {
  root: TooltipRootProps;
  trigger: HTMLElement | null;
  content: HostedContentProps | null;
};

type TooltipProviderProps = React.ComponentProps<
  typeof TooltipPrimitive.Provider
>;

type TooltipHostProps = Omit<TooltipProviderProps, "children"> & {
  registry: TooltipRegistry;
};

type TooltipHostModule = {
  TooltipHost: React.ComponentType<TooltipHostProps>;
};

const HANDLER = /^on[A-Z]/;

function isHandler(value: unknown): value is TriggerHandler {
  return typeof value === "function";
}

function handlersIn(props: object): TriggerHandlers {
  return Object.fromEntries(
    Object.entries(props).filter(
      (pair): pair is [string, TriggerHandler] =>
        HANDLER.test(pair[0]) && isHandler(pair[1]),
    ),
  );
}

function sameProps(a: object | null, b: object | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        Reflect.has(b, key) &&
        Object.is(Reflect.get(a, key), Reflect.get(b, key)),
    )
  );
}

function isTouch(event: React.SyntheticEvent<HTMLElement>): boolean {
  return "pointerType" in event && event.pointerType === "touch";
}

class TooltipEntry {
  readonly id: string;
  private view: TooltipView = { root: {}, trigger: null, content: null };
  private handlers: TriggerHandlers | null = null;
  private hovered: React.SyntheticEvent<HTMLElement> | null = null;
  private focused: React.SyntheticEvent<HTMLElement> | null = null;
  private pressed = false;
  private clearing = 0;
  private slot: HTMLElement | null = null;
  private readonly viewListeners = new Set<() => void>();
  private readonly stateListeners = new Set<() => void>();
  private readonly slotListeners = new Set<() => void>();

  private readonly beforeLoad: TriggerHandlers = {
    onPointerMove: (event) => {
      loadTooltipHost();
      if (!isTouch(event)) {
        this.hovered = event;
      }
    },
    onPointerLeave: () => {
      this.hovered = null;
    },
    onPointerDown: () => {
      this.hovered = null;
      this.pressed = true;
      document.addEventListener(
        "pointerup",
        () => {
          this.pressed = false;
        },
        { once: true },
      );
    },
    onFocus: (event) => {
      loadTooltipHost();
      this.focused = this.pressed ? null : event;
    },
    onBlur: () => {
      this.focused = null;
    },
    onClick: () => {
      this.hovered = null;
      this.focused = null;
    },
  };

  private state: TriggerView = { events: Object.keys(this.beforeLoad) };

  constructor(id: string) {
    this.id = id;
  }

  readonly currentView = (): TooltipView => this.view;

  readonly currentState = (): TriggerView => this.state;

  readonly currentSlot = (): HTMLElement | null => this.slot;

  readonly subscribeView = (listener: () => void): (() => void) =>
    subscribe(this.viewListeners, listener);

  readonly subscribeState = (listener: () => void): (() => void) =>
    subscribe(this.stateListeners, listener);

  readonly subscribeSlot = (listener: () => void): (() => void) =>
    subscribe(this.slotListeners, listener);

  readonly setTrigger = (trigger: HTMLElement | null): void => {
    this.clearing += 1;
    if (trigger !== null) {
      this.clearing = 0;
      if (trigger !== this.view.trigger) {
        this.setView({ trigger });
      }
      return;
    }
    const clearing = this.clearing;
    queueMicrotask(() => {
      if (clearing === this.clearing && this.view.trigger !== null) {
        this.setView({ trigger: null });
      }
    });
  };

  readonly setSlot = (slot: HTMLElement | null): void => {
    if (slot !== this.slot) {
      this.slot = slot;
      notifyAll(this.slotListeners);
    }
  };

  setRoot(root: TooltipRootProps): void {
    if (!sameProps(root, this.view.root)) {
      this.setView({ root });
    }
  }

  setContent(content: HostedContentProps | null): void {
    if (!sameProps(content, this.view.content)) {
      this.setView({ content });
    }
  }

  connect(props: object, state: TriggerState): void {
    const replay = this.handlers === null;
    const handlers = handlersIn(props);
    this.handlers = handlers;
    this.setState({ ...state, events: Object.keys(handlers) });
    if (replay) {
      this.replay(handlers);
    }
  }

  disconnect(): void {
    this.handlers = null;
    this.setState({ events: Object.keys(this.beforeLoad) });
  }

  readonly handle = (
    name: string,
    event: React.SyntheticEvent<HTMLElement>,
  ): void => {
    (this.handlers ?? this.beforeLoad)[name]?.(event);
  };

  private replay(handlers: TriggerHandlers): void {
    const { hovered, focused } = this;
    this.hovered = null;
    this.focused = null;
    if (focused !== null) {
      handlers.onFocus?.(focused);
    } else if (hovered !== null) {
      handlers.onPointerMove?.(hovered);
    }
  }

  private setState(state: TriggerView): void {
    if (
      state["aria-describedby"] !== this.state["aria-describedby"] ||
      state["data-state"] !== this.state["data-state"] ||
      state.events.join() !== this.state.events.join()
    ) {
      this.state = state;
      notifyAll(this.stateListeners);
    }
  }

  private setView(change: Partial<TooltipView>): void {
    this.view = { ...this.view, ...change };
    notifyAll(this.viewListeners);
  }
}

class TooltipRegistry {
  private entries: readonly TooltipEntry[] = [];
  private readonly listeners = new Set<() => void>();

  readonly current = (): readonly TooltipEntry[] => this.entries;

  readonly subscribe = (listener: () => void): (() => void) =>
    subscribe(this.listeners, listener);

  add(entry: TooltipEntry): () => void {
    this.entries = [...this.entries, entry];
    notifyAll(this.listeners);
    return () => {
      this.entries = this.entries.filter((each) => each !== entry);
      notifyAll(this.listeners);
    };
  }
}

function subscribe(listeners: Set<() => void>, listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyAll(listeners: Set<() => void>): void {
  for (const listener of listeners) {
    listener();
  }
}

const hostListeners = new Set<() => void>();
let host: TooltipHostModule | null = null;
let hostLoading: Promise<void> | undefined;

function loadTooltipHost(): void {
  hostLoading ??= import("~/components/ui/tooltip-host").then(
    showLoadedHost,
    reportHostFailure,
  );
}

function showLoadedHost(loaded: TooltipHostModule): void {
  host = loaded;
  notifyAll(hostListeners);
}

function reportHostFailure(error: unknown): void {
  console.error("Verdikt could not load its tooltips.", error);
}

function subscribeToHost(listener: () => void): () => void {
  return subscribe(hostListeners, listener);
}

function loadedHost(): TooltipHostModule | null {
  return host;
}

const RegistryContext = React.createContext<TooltipRegistry | null>(null);

const EntryContext = React.createContext<TooltipEntry | null>(null);

function useEntry(component: string): TooltipEntry {
  const entry = React.use(EntryContext);
  if (entry === null) {
    throw new Error(`${component} must be used within Tooltip`);
  }
  return entry;
}

function TooltipProvider({
  delayDuration = 350,
  children,
  ...props
}: TooltipProviderProps) {
  const [registry] = React.useState(() => new TooltipRegistry());
  const loaded = React.useSyncExternalStore(subscribeToHost, loadedHost);

  React.useEffect(() => {
    if (loaded !== null) {
      return undefined;
    }
    return whenIdle(loadTooltipHost);
  }, [loaded]);

  return (
    <RegistryContext value={registry}>
      {children}
      {loaded !== null && (
        <loaded.TooltipHost
          registry={registry}
          delayDuration={delayDuration}
          {...props}
        />
      )}
    </RegistryContext>
  );
}

function Tooltip({
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  const registry = React.use(RegistryContext);
  if (registry === null) {
    throw new Error("Tooltip must be used within TooltipProvider");
  }
  const id = React.useId();
  const [entry] = React.useState(() => new TooltipEntry(id));

  React.useLayoutEffect(() => {
    entry.setRoot(props);
  });
  React.useLayoutEffect(() => registry.add(entry), [registry, entry]);

  return <EntryContext value={entry}>{children}</EntryContext>;
}

function TooltipTrigger({
  asChild = false,
  "aria-describedby": describedBy,
  ref,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const entry = useEntry("TooltipTrigger");
  const state = React.useSyncExternalStore(
    entry.subscribeState,
    entry.currentState,
  );
  const Comp = asChild ? Slot.Root : "button";
  const describedByAll =
    [describedBy, state["aria-describedby"]].filter(Boolean).join(" ") ||
    undefined;
  const handlers: TriggerHandlers = Object.fromEntries(
    state.events.map((name) => [
      name,
      (event: React.SyntheticEvent<HTMLElement>) => {
        const own: unknown = Reflect.get(props, name);
        if (isHandler(own)) {
          own(event);
        }
        if (!event.defaultPrevented) {
          entry.handle(name, event);
        }
      },
    ]),
  );

  return (
    <Comp
      data-slot="tooltip-trigger"
      data-state={state["data-state"]}
      aria-describedby={describedByAll}
      {...props}
      {...handlers}
      ref={(element: HTMLButtonElement | null) => {
        entry.setTrigger(element);
        assignRef(ref, element);
      }}
    />
  );
}

function assignRef<Value>(
  ref: React.Ref<Value> | undefined,
  value: Value | null,
): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref !== undefined && ref !== null) {
    ref.current = value;
  }
}

function TooltipContent({ children, ...props }: TooltipContentProps) {
  const entry = useEntry("TooltipContent");
  const slot = React.useSyncExternalStore(
    entry.subscribeSlot,
    entry.currentSlot,
  );

  React.useLayoutEffect(() => {
    entry.setContent(props);
  });
  React.useLayoutEffect(
    () => () => {
      entry.setContent(null);
    },
    [entry],
  );

  return slot === null ? null : createPortal(children, slot);
}

export {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  tooltipSurfaceVariants,
  TooltipTrigger,
};
export type { TooltipEntry, TooltipHostProps, TooltipRegistry, TriggerState };
