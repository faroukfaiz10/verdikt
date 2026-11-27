import { createContext, useContext } from "react";

export type FindMove = { count: number; step: 1 | -1 };

export type FindResult = { current: number; total: number; pending: boolean };

export type FindState = {
  active: boolean;
  query: string;
  move: FindMove;
  report: (result: FindResult) => void;
  close: () => void;
};

export const NO_RESULT: FindResult = { current: 0, total: 0, pending: false };

const IDLE: FindState = {
  active: false,
  query: "",
  move: { count: 0, step: 1 },
  report: () => null,
  close: () => null,
};

const FindContext = createContext<FindState>(IDLE);

export const FindProvider = FindContext.Provider;

export function useFind(): FindState {
  return useContext(FindContext);
}
