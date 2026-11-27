import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { arrangeById } from "~/lib/item-order";

type Reorderable = { id: string };

type Reordering = {
  id: string;
  order: string[];
  dragging: boolean;
};

type ItemMove = { from: number; to: number };

type ReorderOptions<Item> = {
  items: Item[];
  listRef: React.RefObject<HTMLElement | null>;
  onReorder: (items: Item[]) => void;
};

export type ReorderHandleProps = {
  "data-reorder-handle": string;
  onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
};

const ROW_SELECTOR = "[data-reorder-row]";

function handleSelector(id: string): string {
  return `[data-reorder-handle="${CSS.escape(id)}"]`;
}

function rowIndexAt(list: HTMLElement | null, clientY: number): number | null {
  const rows = [...(list?.querySelectorAll(ROW_SELECTOR) ?? [])];
  if (rows.length === 0) {
    return null;
  }
  const below = rows.findIndex(
    (row) => clientY < row.getBoundingClientRect().bottom,
  );
  return below === -1 ? rows.length - 1 : below;
}

function moveItem<Item>(items: Item[], move: ItemMove): Item[] {
  const moved = items[move.from];
  if (moved === undefined || move.to < 0 || move.to >= items.length) {
    return items;
  }
  const rest = items.filter((_item, index) => index !== move.from);
  return [...rest.slice(0, move.to), moved, ...rest.slice(move.to)];
}

function idsOf(items: Reorderable[]): string[] {
  return items.map((item) => item.id);
}

function isSameOrder(order: string[], items: Reorderable[]): boolean {
  return (
    order.length === items.length &&
    items.every((item, index) => item.id === order[index])
  );
}

export function useReorder<Item extends Reorderable>({
  items,
  listRef,
  onReorder,
}: ReorderOptions<Item>) {
  const [reordering, setReordering] = useState<Reordering | null>(null);
  const reorderingRef = useRef<Reordering | null>(null);
  const focusAfterMove = useRef<string | null>(null);
  const [seenItems, setSeenItems] = useState(items);
  if (seenItems !== items) {
    setSeenItems(items);
    if (reordering !== null && !reordering.dragging) {
      setReordering(null);
    }
  }
  const current =
    reordering !== null && (reordering.dragging || seenItems === items)
      ? reordering
      : null;
  const shown = current === null ? items : arrangeById(items, current.order);
  const dragging = current?.dragging === true;

  const update = (next: Reordering | null): void => {
    reorderingRef.current = next;
    setReordering(next);
  };

  useLayoutEffect(() => {
    const id = focusAfterMove.current;
    if (id === null) {
      return;
    }
    const handle = listRef.current?.querySelector<HTMLElement>(
      handleSelector(id),
    );
    if (handle !== null && handle !== undefined) {
      focusAfterMove.current = null;
      handle.focus();
    }
  });

  const onPointerMove = useEffectEvent((event: PointerEvent): void => {
    const dragged = reorderingRef.current;
    const at = rowIndexAt(listRef.current, event.clientY);
    if (dragged === null || at === null) {
      return;
    }
    const order = idsOf(arrangeById(items, dragged.order));
    update({
      ...dragged,
      order: moveItem(order, { from: order.indexOf(dragged.id), to: at }),
    });
  });

  const onPointerUp = useEffectEvent((): void => {
    const dragged = reorderingRef.current;
    if (dragged === null) {
      return;
    }
    const dropped = arrangeById(items, dragged.order);
    if (isSameOrder(idsOf(items), dropped)) {
      update(null);
      return;
    }
    update({ ...dragged, order: idsOf(dropped), dragging: false });
    onReorder(dropped);
  });

  const onCancel = useEffectEvent((): void => {
    update(null);
  });

  const onKeyDown = useEffectEvent((event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      update(null);
    }
  });

  useEffect(() => {
    if (!dragging) {
      return;
    }
    const move = (event: PointerEvent): void => {
      onPointerMove(event);
    };
    const drop = (): void => {
      onPointerUp();
    };
    const cancel = (): void => {
      onCancel();
    };
    const escape = (event: KeyboardEvent): void => {
      onKeyDown(event);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape, true);
    };
  }, [dragging]);

  const handleProps = (id: string): ReorderHandleProps => ({
    "data-reorder-handle": id,
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      update({ id, order: idsOf(shown), dragging: true });
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
        return;
      }
      event.preventDefault();
      const from = shown.findIndex((item) => item.id === id);
      const to = from + (event.key === "ArrowUp" ? -1 : 1);
      if (from === -1 || to < 0 || to >= shown.length) {
        return;
      }
      const order = moveItem(shown, { from, to });
      focusAfterMove.current = id;
      update({ id, order: idsOf(order), dragging: false });
      onReorder(order);
    },
  });

  return {
    items: shown,
    draggingId: dragging ? current.id : null,
    handleProps,
  };
}
