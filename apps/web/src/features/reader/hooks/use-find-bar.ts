import { useState } from "react";

import {
  type FindMove,
  type FindResult,
  type FindState,
  NO_RESULT,
} from "~/features/reader/components/find/find-context";

type FindBarState = {
  open: boolean;
  query: string;
  result: FindResult;
  focus: number;
  setQuery: (query: string) => void;
  show: () => void;
  toggle: () => void;
  close: () => void;
  next: () => void;
  previous: () => void;
  state: FindState;
};

export function useFindBar(shown: boolean): FindBarState {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState(0);
  const [move, setMove] = useState<FindMove>({ count: 0, step: 1 });
  const [result, setResult] = useState<FindResult>(NO_RESULT);

  const show = () => {
    setOpen(true);
    setFocus((count) => count + 1);
  };
  const close = () => {
    setOpen(false);
  };
  const step = (direction: 1 | -1) => {
    setMove((previous) => ({ count: previous.count + 1, step: direction }));
  };
  const active = open && shown;

  const state: FindState = {
    active,
    query,
    move,
    close,
    report: setResult,
  };

  return {
    open,
    query,
    result,
    focus,
    setQuery,
    show,
    toggle: () => {
      if (open) close();
      else show();
    },
    close,
    next: () => {
      step(1);
    },
    previous: () => {
      step(-1);
    },
    state,
  };
}
