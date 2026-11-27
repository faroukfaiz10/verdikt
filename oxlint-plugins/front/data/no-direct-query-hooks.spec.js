import { suite } from "../../kit/cases.js";
import { noDirectQueryHooks as rule } from "./no-direct-query-hooks.js";

const sessionList =
  "apps/web/src/features/sessions/components/session-list.tsx";
const advice =
  /Call it in the slice's container and hand the result down through props, or put it behind a hook living in a `\*\.queries\.ts` or `\*\.mutations\.ts` file under `api\/`\. A hook that several features share lives in `apps\/web\/src\/api\/<name>\.queries\.ts`\.$/;
const startsWith = (hook) =>
  new RegExp(`^${hook} is called from a file other than a container`);

suite(rule, {
  accepts: [
    {
      title: "useQuery inside a feature api queries file",
      file: "apps/web/src/features/sessions/api/sessions.queries.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useSessions = () => useQuery({ queryKey: ["sessions"], queryFn: () => [] });`,
    },
    {
      title: "useMutation in a mutations file at a feature root",
      file: "apps/web/src/features/sessions/session.mutations.ts",
      source: `import { useMutation } from "@tanstack/react-query";
export const useEndSession = () => useMutation({ mutationFn: async () => true });`,
    },
    {
      title: "a component importing a non-hook TanStack export",
      file: sessionList,
      source: `import { keepPreviousData } from "@tanstack/react-query";
export const placeholder = keepPreviousData;`,
    },
    {
      title: "a component importing useQuery from the app's own queries module",
      file: sessionList,
      source: `import { useQuery } from "../api/sessions.queries";
export const SessionList = () => useQuery();`,
    },
    {
      title: "a TanStack namespace used only for the query client",
      file: sessionList,
      source: `import * as Tanstack from "@tanstack/react-query";
export const SessionList = () => Tanstack.useQueryClient();`,
    },
    {
      title: "a generated hook inside an api queries file",
      file: "apps/web/src/features/sessions/api/sessions.queries.ts",
      source: `import { useListSessions } from "@repo/sdk-console/react-query";
export const useSessions = () => useListSessions();`,
    },
    {
      title: "a generated mutation hook inside an api mutations file",
      file: "apps/web/src/features/sessions/api/sessions.mutations.ts",
      source: `import { useEndSession } from "@repo/sdk-console/react-query";
export const useStopSession = () => useEndSession();`,
    },
    {
      title: "a generated hook in a feature-root container",
      file: "apps/web/src/features/sessions/sessions.container.tsx",
      source: `import { useListSessions } from "@repo/sdk-console/react-query";
export const SessionsContainer = () => useListSessions();`,
    },
    {
      title: "useMutation in a container nested below the feature root",
      file: "apps/web/src/features/sessions/components/replay/replay.container.tsx",
      source: `import { useMutation } from "@tanstack/react-query";
export const ReplayContainer = () => useMutation({});`,
    },
    {
      title: "a generated hook in a container nested below the feature root",
      file: "apps/web/src/features/sessions/components/replay/replay.container.tsx",
      source: `import { useEndSession } from "@repo/sdk-console/react-query";
export const ReplayContainer = () => useEndSession();`,
    },
    {
      title: "a route prefetching through generated query options",
      file: "apps/web/src/routes/_signed-in/sessions.tsx",
      source: `import { listSessionsQueryOptions } from "@repo/sdk-console/react-query";
export const loader = ({ client }) => client.ensureQueryData(listSessionsQueryOptions());`,
    },
    {
      title: "a component importing a generated query key",
      file: sessionList,
      source: `import { getListSessionsQueryKey } from "@repo/sdk-console/react-query";
export const sessionsKey = getListSessionsQueryKey();`,
    },
    {
      title: "a component importing generated query options",
      file: sessionList,
      source: `import { getListSessionsQueryOptions } from "@repo/sdk-console/react-query";
export const sessionsOptions = getListSessionsQueryOptions();`,
    },
    {
      title: "a component with a type-only import of a generated hook",
      file: sessionList,
      source: `import type { useListSessions } from "@repo/sdk-console/react-query";
export type Sessions = ReturnType<typeof useListSessions>;`,
    },
    {
      title: "a component with an inline type specifier for a generated hook",
      file: sessionList,
      source: `import { type useListSessions } from "@repo/sdk-console/react-query";
export type ListHook = typeof useListSessions;`,
    },
    {
      title: "a component with a type-only namespace import of the SDK",
      file: sessionList,
      source: `import type * as Console from "@repo/sdk-console/react-query";
export type ListHook = typeof Console.useListSessions;`,
    },
    {
      title: "a component importing a use name from the SDK schemas entry",
      file: sessionList,
      source: `import { useSessionSchema } from "@repo/sdk-console/schemas";
export const schema = useSessionSchema;`,
    },
    {
      title: "an SDK namespace used only for a query key",
      file: sessionList,
      source: `import * as Console from "@repo/sdk-console/react-query";
export const sessionsKey = Console.getListSessionsQueryKey();`,
    },
    {
      title: "useQuery in a companion feature's api queries file",
      file: "apps/companion/src/features/agents/api/agents.queries.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useAgents = () => useQuery({ queryKey: ["agents"] });`,
    },
    {
      title: "a default import of TanStack Query",
      file: sessionList,
      source: `import tanstack from "@tanstack/react-query";
export const client = tanstack;`,
    },
    {
      title: "a deeper SDK entry that is not react-query itself",
      file: sessionList,
      source: `import { useQuery } from "@repo/sdk-console/react-query/legacy";
export const SessionList = () => useQuery();`,
    },
  ],
  rejects: [
    {
      title: "a route calling a generated hook",
      file: "apps/web/src/routes/_signed-in/sessions.tsx",
      source: `import { useListSessions } from "@repo/sdk-console/react-query";
export const Route = () => useListSessions();`,
      problems: 1,
    },
    {
      title: "a route calling useMutation",
      file: "apps/web/src/routes/_signed-in/sessions.tsx",
      source: `import { useMutation } from "@tanstack/react-query";
export const Route = () => useMutation({});`,
      problems: 1,
    },
    {
      title: "a component whose name only mentions container",
      file: "apps/web/src/features/sessions/components/session-container-header.tsx",
      source: `import { useListSessions } from "@repo/sdk-console/react-query";
export const Header = () => useListSessions();`,
      problems: 1,
    },
    {
      title: "a component calling useQuery",
      file: sessionList,
      source: `import { useQuery } from "@tanstack/react-query";
export const SessionList = () => useQuery({ queryKey: ["sessions"] });`,
      problems: [{ says: startsWith("useQuery"), line: 1, column: 10 }],
    },
    {
      title: "a component calling useQuery gets the advice",
      file: sessionList,
      source: `import { useQuery } from "@tanstack/react-query";
export const SessionList = () => useQuery({ queryKey: ["sessions"] });`,
      problems: [{ says: advice }],
    },
    {
      title: "a component calling useMutation",
      file: sessionList,
      source: `import { useMutation } from "@tanstack/react-query";
export const SessionList = () => useMutation({});`,
      problems: [{ says: startsWith("useMutation") }],
    },
    {
      title: "two data hooks and the query client in one import",
      file: sessionList,
      source: `import { useSuspenseQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
export const SessionList = () => [useSuspenseQuery({}), useInfiniteQuery({}), useQueryClient()];`,
      problems: [
        { says: startsWith("useSuspenseQuery"), column: 10 },
        { says: startsWith("useInfiniteQuery"), column: 28 },
      ],
    },
    {
      title: "the remaining TanStack data hooks",
      file: sessionList,
      source: `import { useQueries, useSuspenseQueries, useSuspenseInfiniteQuery } from "@tanstack/react-query";
export const hooks = [useQueries, useSuspenseQueries, useSuspenseInfiniteQuery];`,
      problems: [
        { says: startsWith("useQueries") },
        { says: startsWith("useSuspenseQueries") },
        { says: startsWith("useSuspenseInfiniteQuery") },
      ],
    },
    {
      title: "a TanStack namespace calling useQuery",
      file: sessionList,
      source: `import * as Tanstack from "@tanstack/react-query";
export const SessionList = () => Tanstack.useQuery({ queryKey: ["sessions"] });`,
      problems: [{ says: startsWith("useQuery"), line: 2, column: 34 }],
    },
    {
      title: "useQuery in a feature hooks file",
      file: "apps/web/src/features/sessions/hooks/use-session-count.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useSessionCount = () => useQuery({ queryKey: ["count"] });`,
      problems: [{ says: advice }],
    },
    {
      title: "a generated hook in a component",
      file: sessionList,
      source: `import { useGetSession } from "@repo/sdk-console/react-query";
export const SessionList = () => useGetSession();`,
      problems: [{ says: startsWith("useGetSession") }],
    },
    {
      title: "a generated hook in a component gets the advice",
      file: sessionList,
      source: `import { useGetSession } from "@repo/sdk-console/react-query";
export const SessionList = () => useGetSession();`,
      problems: [{ says: advice }],
    },
    {
      title: "a query key getter beside two generated hooks",
      file: sessionList,
      source: `import { getSessionQueryKey, useGetSession, useEndSession } from "@repo/sdk-console/react-query";
export const parts = [getSessionQueryKey, useGetSession, useEndSession];`,
      problems: [
        { says: startsWith("useGetSession") },
        { says: startsWith("useEndSession") },
      ],
    },
    {
      title: "a renamed generated hook reported under its generated name",
      file: sessionList,
      source: `import { useGetSession as useCurrentSession } from "@repo/sdk-console/react-query";
export const SessionList = () => useCurrentSession();`,
      problems: [{ says: startsWith("useGetSession") }],
    },
    {
      title: "an SDK namespace calling a generated hook",
      file: sessionList,
      source: `import * as Console from "@repo/sdk-console/react-query";
export const SessionList = () => Console.useGetSession();`,
      problems: [{ says: startsWith("useGetSession") }],
    },
    {
      title: "a generated hook in a feature hooks file",
      file: "apps/web/src/features/sessions/hooks/use-session.ts",
      source: `import { useGetSession } from "@repo/sdk-console/react-query";
export const useSession = () => useGetSession();`,
      problems: 1,
    },
    {
      title: "a generated hook in a shared component",
      file: "apps/web/src/components/session-badge.tsx",
      source: `import { useGetSession } from "@repo/sdk-console/react-query";
export const SessionBadge = () => useGetSession();`,
      problems: 1,
    },
    {
      title: "a hook from another SDK package in a companion component",
      file: "apps/companion/src/features/agents/components/agent-list.tsx",
      source: `import { useListAgents } from "@repo/sdk-companion/react-query";
export const AgentList = () => useListAgents();`,
      problems: [{ says: startsWith("useListAgents") }],
    },
    {
      title: "useQuery in a companion component",
      file: "apps/companion/src/features/agents/components/agent-list.tsx",
      source: `import { useQuery } from "@tanstack/react-query";
export const AgentList = () => useQuery({});`,
      problems: [{ says: advice }],
    },
    {
      title: "useQuery in a companion hooks file",
      file: "apps/companion/src/features/agents/hooks/use-agents.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useAgents = () => useQuery({});`,
      problems: 1,
    },
    {
      title: "useQuery in a hook module at a feature root",
      file: "apps/web/src/features/sessions/use-sessions.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useSessions = () => useQuery({});`,
      problems: 1,
    },
    {
      title: "useQuery in the shared lib api module",
      file: "apps/web/src/lib/api.ts",
      source: `import { useQuery } from "@tanstack/react-query";
export const useBackend = () => useQuery({});`,
      problems: 1,
    },
    {
      title: "a Windows path to a component calling useQuery",
      file: "apps\\web\\src\\features\\sessions\\components\\session-list.tsx",
      source: `import { useQuery } from "@tanstack/react-query";
export const SessionList = () => useQuery({});`,
      problems: 1,
    },
  ],
});
