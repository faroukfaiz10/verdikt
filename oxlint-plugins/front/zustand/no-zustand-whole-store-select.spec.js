import { suite } from "../../kit/cases.js";
import { noZustandWholeStoreSelect as rule } from "./no-zustand-whole-store-select.js";

const file = "/verdikt/apps/web/src/tasks/components/task-board.tsx";

function bare(hook) {
  return {
    says: new RegExp(
      `^\`${hook}\\(\\)\` is called without a selector[^]*such as \`${hook}\\(\\(s\\) => s\\.field\\)\``,
    ),
  };
}

function identity(hook) {
  return {
    says: new RegExp(
      `^\`\\(s\\) => s\` is an identity selector[^]*subscribes \`${hook}\` to the whole store`,
    ),
  };
}

suite(rule, {
  accepts: [
    {
      title: "a store hook with a field selector",
      file,
      source: `const tasks = useTaskStore((s) => s.tasks);`,
    },
    {
      title: "a store hook with a block-body selector returning a field",
      file,
      source: `const tasks = useTaskStore((s) => { return s.tasks; });`,
    },
    {
      title: "a block-body selector returning the whole state",
      file,
      source: `const all = useTaskStore((s) => { return s; });`,
    },
    {
      title: "a store hook with a destructuring selector",
      file,
      source: `const tasks = useTaskStore(({ tasks }) => tasks);`,
    },
    {
      title: "a named selector passed by reference",
      file,
      source: `function selectTasks(s) { return s.tasks; }
      const tasks = useTaskStore(selectTasks);`,
    },
    {
      title: "a hook that is not a store hook",
      file,
      source: `const board = useTaskBoard();`,
    },
    {
      title: "getState on a store hook",
      file,
      source: `const snapshot = useTaskStore.getState();`,
    },
    {
      title: "setState on a store hook",
      file,
      source: `useTaskStore.setState({ tasks: [] });`,
    },
    {
      title: "a lowercase usestore call",
      file,
      source: `const all = usestore();`,
    },
    {
      title: "the bare name useStore",
      file,
      source: `const all = useStore();`,
    },
    {
      title: "a selector returning its second parameter",
      file,
      source: `const other = useTaskStore((s, previous) => previous);`,
    },
  ],
  rejects: [
    {
      title: "a store hook called without a selector",
      file,
      source: `function TaskBoard() {
        const { tasks } = useTaskStore();
        return <ul>{tasks.map(String)}</ul>;
      }`,
      problems: [bare("useTaskStore")],
    },
    {
      title: "a store hook given (s) => s",
      file,
      source: `const everything = useTaskStore((s) => s);`,
      problems: [identity("useTaskStore")],
    },
    {
      title: "another store hook given an identity with a longer name",
      file,
      source: `const sessions = useAgentSessionStore((sessionState) => sessionState);`,
      problems: [identity("useAgentSessionStore")],
    },
    {
      title: "a bare call and an identity selector in one file",
      file,
      source: `const first = useV2Store();
      const second = useV2Store((x, previous) => x);`,
      problems: [
        { ...bare("useV2Store"), line: 1 },
        { ...identity("useV2Store"), line: 2 },
      ],
    },
  ],
});
