import { suite } from "../../kit/cases.js";
import { queriesAndMutationsExportOnlyHooks as rule } from "./queries-and-mutations-export-only-hooks.js";

const flowsQueries = "apps/web/src/features/flows/api/flows.queries.ts";
const quoted = (name, role = "queries") =>
  new RegExp(
    `^"${name.replace(/[*<>]/g, "\\$&")}" should not leave this \\*\\.${role}\\.ts file`,
  );

suite(rule, {
  accepts: [
    {
      title: "an exported hook function",
      file: flowsQueries,
      source: "export function useFlows() { return []; }",
    },
    {
      title: "an exported hook arrow const",
      file: flowsQueries,
      source: "export const useFlow = (id) => ({ id });",
    },
    {
      title: "a hook in a companion feature's mutations file",
      file: "apps/companion/src/features/flows/api/flows.mutations.ts",
      source: "export function useRestartFlow() { return null; }",
    },
    {
      title: "an exported type alias",
      file: flowsQueries,
      source: "export type FlowStatus = 'idle' | 'running';",
    },
    {
      title: "an exported interface",
      file: flowsQueries,
      source: "export interface FlowStep { name: string }",
    },
    {
      title: "an unexported fetcher beside the hook calling it",
      file: flowsQueries,
      source:
        "function readFlows() { return []; }\nexport const useFlows = () => readFlows();",
    },
    {
      title: "a hook exported by specifier",
      file: flowsQueries,
      source: "const useFlows = () => [];\nexport { useFlows };",
    },
    {
      title: "a hook exported under a hook alias",
      file: flowsQueries,
      source: "const readFlows = () => [];\nexport { readFlows as useFlows };",
    },
    {
      title: "a hook name starting with a digit after use",
      file: flowsQueries,
      source: "export const use2faFlow = () => null;",
    },
    {
      title: "a type exported through export type braces",
      file: flowsQueries,
      source: "type FlowStep = { name: string };\nexport type { FlowStep };",
    },
    {
      title: "a type exported through an inline type specifier",
      file: flowsQueries,
      source:
        "type FlowStep = { name: string };\nconst useFlows = () => [];\nexport { type FlowStep, useFlows };",
    },
    {
      title: "a type-only star re-export",
      file: flowsQueries,
      source: 'export type * from "./flow-types";',
    },
    {
      title: "a non-hook export from a queries spec",
      file: "apps/web/src/features/flows/api/flows.queries.spec.ts",
      source: "export function buildFlow() { return {}; }",
    },
    {
      title: "a non-hook export from a shared lib module",
      file: "apps/web/src/lib/flow-labels.ts",
      source: "export function labelFlow() { return ''; }",
    },
    {
      title: "a Windows path to a shared api queries file exporting a hook",
      file: "apps\\web\\src\\api\\flows.queries.ts",
      source: "export const useFlows = () => [];",
    },
  ],
  rejects: [
    {
      title: "an exported non-hook function",
      file: flowsQueries,
      source: "export function readFlows() { return []; }",
      problems: [{ says: quoted("readFlows"), line: 1, column: 17 }],
    },
    {
      title: "an exported async non-hook function in a mutations file",
      file: "apps/web/src/features/flows/api/flows.mutations.ts",
      source: "export async function restartFlow() { return null; }",
      problems: [{ says: quoted("restartFlow", "mutations") }],
    },
    {
      title: "an exported non-hook const",
      file: flowsQueries,
      source: "export const flowsKey = ['flows'];",
      problems: [{ says: quoted("flowsKey"), column: 14 }],
    },
    {
      title: "a function named user without a capital after use",
      file: flowsQueries,
      source: "export function user() { return null; }",
      problems: [{ says: quoted("user") }],
    },
    {
      title: "an exported class",
      file: flowsQueries,
      source: "export class FlowClient {}",
      problems: [{ says: quoted("FlowClient") }],
    },
    {
      title: "an exported enum",
      file: flowsQueries,
      source: "export enum FlowState { Idle, Running }",
      problems: [{ says: quoted("FlowState") }],
    },
    {
      title: "a non-hook function exported by specifier",
      file: flowsQueries,
      source: "function readFlows() { return []; }\nexport { readFlows };",
      problems: [{ says: quoted("readFlows"), line: 2, column: 10 }],
    },
    {
      title: "a hook re-exported under a non-hook alias",
      file: flowsQueries,
      source: "const useFlows = () => [];\nexport { useFlows as flows };",
      problems: [{ says: quoted("flows"), line: 2, column: 22 }],
    },
    {
      title: "an exported object destructuring",
      file: flowsQueries,
      source: "export const { useFlows, readFlows } = makeFlowHooks();",
      problems: [{ says: quoted("<destructured>") }],
    },
    {
      title: "two declarators where only one is a hook",
      file: flowsQueries,
      source: "export const useFlows = () => [], flowsKey = ['flows'];",
      problems: [{ says: quoted("flowsKey") }],
    },
    {
      title: "a default export of a hook-named function",
      file: flowsQueries,
      source: "export default function useFlows() { return []; }",
      problems: [{ says: quoted("default") }],
    },
    {
      title: "a star re-export of a module",
      file: flowsQueries,
      source: 'export * from "./flow-readers";',
      problems: [{ says: quoted("*"), column: 15 }],
    },
    {
      title: "a hook-named namespace re-export",
      file: flowsQueries,
      source: 'export * as useFlowReaders from "./flow-readers";',
      problems: [{ says: quoted("useFlowReaders"), column: 13 }],
    },
    {
      title: "a non-hook function in a queries tsx file",
      file: "apps/web/src/features/flows/api/flows.queries.tsx",
      source: "export function readFlows() { return []; }",
      problems: [{ says: quoted("readFlows") }],
    },
    {
      title:
        "a Windows path to a feature api queries file exporting a non-hook",
      file: "apps\\web\\src\\features\\flows\\api\\flows.queries.ts",
      source: "export function readFlows() { return []; }",
      problems: [{ says: /keeps its cache key, retries and invalidation/ }],
    },
  ],
});
