---
status: accepted
---

# 0127 — Split code loads into a store, not through React.lazy

`apps/web` keeps the first screen small by splitting out what it does not need at once: the reader, the comments, the terminal, the dialogs, the row menu, the toaster. Loaded through `React.lazy` inside a `Suspense` boundary, each of them showed late. React 19 notes the time of the last fallback it committed, anywhere in the page, and holds back a retry that would reveal suspended content until 300 ms after it (`FALLBACK_THROTTLE_MS`). So a part whose code arrived in 30 ms still showed about 300 ms after the click: the comment cards of a document opened by a click came about 280 ms after its text, and the menu of the first right-click on a task row about 315 ms after it. `act()` skips that wait, so no spec saw it.

**Split code loads into a store of `apps/web/src/lib/loaded-code.ts`.** `loadedCode(load, what)` starts the import once, keeps what it gives, tells its subscribers, and logs a failed load and tries it again the next time something asks. A component reads it through `useSyncExternalStore`, whose update React renders at once: `useLoadedCode` returns what is loaded or `null` and starts the load the first time it renders, and `loadedComponent(code, untilLoaded)` renders what it is given until the component is in, then the component with its props. Two parts that show the same module share one store, as the task shell and the session terminal share the terminal view's, which the terminal preload fills at idle.

**`verdikt-react/no-react-lazy` refuses `lazy` from `react` in `apps/web`**, named, aliased or on a namespace import. The routes of TanStack Router keep their `.lazy` files: the router loads a route's code before it renders the route, with no Suspense boundary to reveal.

**A spec proves a part shows without that wait outside `act()`.** It renders the part, awaits the import of its module, then calls `settleWithoutAct()` of `apps/web/src/__tests__/settle-without-act.ts`, which turns the event loop with `IS_REACT_ACT_ENVIRONMENT` off. The same spec with `React.lazy` fails, since React's wait runs on a timer the turns do not reach; it bounds no wall time (ADR-0115).

Rejected: keeping `React.lazy` and preloading every chunk at idle, which still waits on the first showing when the user is quicker than idle, and cannot help a boundary whose fallback was committed less than 300 ms before; `startTransition` around the state that mounts the part, which keeps the old screen up instead of showing the part sooner; a copy of the store in each feature, which the reader panel, the tab stack and the tooltip host each had before this.
