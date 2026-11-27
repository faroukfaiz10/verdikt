import { suite } from "../../kit/cases.js";
import { noManualMemoization as rule } from "./no-manual-memoization.js";

const file = "/verdikt/apps/web/src/flows/components/flow-graph.tsx";

function byHand(hook) {
  return { says: new RegExp(`^\`${hook}\` memoizes by hand`) };
}

suite(rule, {
  accepts: [
    {
      title: "useState imported from React and a total computed inline",
      file,
      source: `import { useState } from "react";
      function SessionCost({ turns }) {
        const [expanded] = useState(false);
        const tokens = turns.reduce((sum, turn) => sum + turn.tokens, 0);
        return expanded ? <p>{tokens}</p> : null;
      }`,
    },
    {
      title: "a useMemo imported from a project module",
      file,
      source: `import { useMemo } from "@/agents/cache";
      const warmed = useMemo(() => "agent");`,
    },
    {
      title: "a locally declared useCallback called in JSX",
      file,
      source: `function useCallback(handler) { return handler; }
      const Retry = () => <button onClick={useCallback(() => 1)}>retry</button>;`,
    },
    {
      title: "a memo method on a project object",
      file,
      source: `import { panels } from "./panels";
      const TaskPanel = panels.memo(() => <div />);`,
    },
    {
      title: "memo imported from react-dom",
      file,
      source: `import { memo } from "react-dom";
      memo(() => null);`,
    },
    {
      title: "a React useMemo passed around without being called",
      file,
      source: `import { useMemo } from "react";
      export const cacheStep = useMemo;`,
    },
    {
      title: "a React hook reached through a computed member",
      file,
      source: `import React from "react";
      const cached = React["useMemo"](() => 1, []);`,
    },
    {
      title: "a local useMemo shadowing the React import",
      file,
      source: `import { useMemo } from "react";
      function summarise() {
        const useMemo = (compute) => compute();
        return useMemo(() => 3);
      }`,
    },
  ],
  rejects: [
    {
      title: "a React useMemo wrapping a computation",
      file,
      source: `import { useMemo } from "react";
      function TaskProgress({ steps }) {
        const done = useMemo(() => steps.filter((step) => step.done).length, [steps]);
        return <meter value={done} />;
      }`,
      problems: [byHand("useMemo")],
    },
    {
      title: "a React useCallback wrapping a handler",
      file,
      source: `import { useCallback } from "react";
      function StopAgent({ onStop }) {
        const stop = useCallback(() => onStop("agent"), [onStop]);
        return <button onClick={stop}>stop</button>;
      }`,
      problems: [byHand("useCallback")],
    },
    {
      title: "a component wrapped in React memo",
      file,
      source: `import { memo } from "react";
      export const CommentAvatar = memo(function CommentAvatar({ author }) { return <img src={author.picture} />; });`,
      problems: [byHand("memo")],
    },
    {
      title: "useMemo called through an alias",
      file,
      source: `import { useMemo as keepSorted } from "react";
      const Timeline = ({ events }) => <ol>{keepSorted(() => events.map(String), [events])}</ol>;`,
      problems: [byHand("useMemo")],
    },
    {
      title: "useCallback called on a namespace import",
      file,
      source: `import * as R from "react";
      function MergeButton({ merge }) {
        const onMerge = R.useCallback(() => merge("worktree"), [merge]);
        return <button onClick={onMerge} />;
      }`,
      problems: [byHand("useCallback")],
    },
    {
      title: "memo called on a default import",
      file,
      source: `import ReactLib from "react";
      const StatusDot = ReactLib.memo(() => <span>live</span>);`,
      problems: [byHand("memo")],
    },
    {
      title: "useMemo imported under a string name",
      file,
      source: `import { "useMemo" as hold } from "react";
      hold(() => 0, []);`,
      problems: [byHand("useMemo")],
    },
    {
      title: "useMemo and useCallback each called once",
      file,
      source: `import { useCallback, useMemo } from "react";
      function ArtefactGrid({ artefacts, open }) {
        const visible = useMemo(() => artefacts.filter(Boolean), [artefacts]);
        const pick = useCallback((id) => open(id), [open]);
        return <ul onClick={pick}>{visible.length}</ul>;
      }`,
      problems: [
        { ...byHand("useMemo"), line: 3 },
        { ...byHand("useCallback"), line: 4 },
      ],
    },
  ],
});
