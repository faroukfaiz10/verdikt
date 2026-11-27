import { suite } from "../../kit/cases.js";
import { noExportedZustandStore as rule } from "./no-exported-zustand-store.js";

const storeFile = "/verdikt/apps/web/src/sessions/stores/session-store.ts";
const advice = {
  says: /export selector hooks \(useField\) and a useActions hook instead/,
};

function rawStore(name) {
  return {
    says: new RegExp(`^\`${name}\` is exported as the raw zustand store`),
  };
}

suite(rule, {
  accepts: [
    {
      title: "a private store with a field hook and an action hook",
      file: storeFile,
      source: `import { create } from "zustand";
      const useSessionStore = create((set) => ({ active: null, close: () => set({ active: null }) }));
      export const useActiveSession = () => useSessionStore((s) => s.active);
      export const useCloseSession = () => useSessionStore((s) => s.close);`,
    },
    {
      title: "a raw store exported from a feature folder",
      file: "/verdikt/apps/web/src/sessions/session-panel.ts",
      source: `import { create } from "zustand";
      export const useSessionStore = create(() => ({ active: null }));`,
    },
    {
      title: "a store-named hook that reads a React context",
      file: storeFile,
      source: `import { useContext } from "react";
      export const useAgentStore = () => useContext(AgentContext);`,
    },
    {
      title: "a created store bound to a camel-case name",
      file: storeFile,
      source: `import { create } from "zustand";
      export const sessionState = create(() => ({ active: null }));`,
    },
    {
      title: "a type alias named like a store hook",
      file: storeFile,
      source: `export type useSessionStore = { active: string | null };`,
    },
    {
      title: "the bare name useStore",
      file: storeFile,
      source: `import { create } from "zustand";
      export const useStore = create(() => ({}));`,
    },
    {
      title: "a destructured export of a created store",
      file: storeFile,
      source: `import { create } from "zustand";
      export const { useTaskStore } = create(() => ({}));`,
    },
    {
      title: "a store exported through a list and as default",
      file: storeFile,
      source: `import { create } from "zustand";
      const useSessionStore = create(() => ({}));
      export { useSessionStore };
      export default useSessionStore;`,
    },
    {
      title: "a folder whose name only starts with stores",
      file: "/verdikt/apps/web/src/worktrees/stores-legacy/worktree.ts",
      source: `import { create } from "zustand";
      export const useWorktreeStore = create(() => ({}));`,
    },
  ],
  rejects: [
    {
      title: "a store created with create and exported",
      file: storeFile,
      source: `import { create } from "zustand";
      export const useSessionStore = create(() => ({ active: null }));`,
      problems: [rawStore("useSessionStore")],
    },
    {
      title: "a store created with the curried form and exported",
      file: storeFile,
      source: `import { create } from "zustand";
      type Draft = { comment: string };
      export const useCommentDraftStore = create<Draft>()((set) => ({ comment: "" }));`,
      problems: [advice],
    },
    {
      title: "a store created through a namespace import",
      file: storeFile,
      source: `import * as zustand from "zustand";
      export const useAgentStore = zustand.create(() => ({ model: "default" }));`,
      problems: [rawStore("useAgentStore")],
    },
    {
      title: "a store created through a bracketed create binding",
      file: storeFile,
      source: `import * as zustand from "zustand";
      export const useWorktreeStore = zustand[create](() => ({ branch: "main" }));`,
      problems: [rawStore("useWorktreeStore")],
    },
    {
      title: "a store exported from a singular store folder in another app",
      file: "/verdikt/apps/desk/src/store/flow.ts",
      source: `import { create } from "zustand";
      export const useFlowStore = create(persist(() => ({ step: 0 }), { name: "flow" }));`,
      problems: [rawStore("useFlowStore")],
    },
    {
      title: "a store exported with let from a Windows path",
      file: "C:\\verdikt\\apps\\web\\src\\stores\\artefacts.ts",
      source: `import { create } from "zustand";
      export let useArtefactStore = create()()(() => ({ files: [] }));`,
      problems: [{ ...rawStore("useArtefactStore"), line: 2, column: 18 }],
    },
  ],
});
