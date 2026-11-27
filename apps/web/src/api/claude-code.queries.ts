import type { ClaudeCode, ClaudeCodeInstallation } from "@repo/sdk";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { claudeCodeQuery, claudeModelsQuery } from "~/lib/host-queries";
import { MESSAGES } from "~/lib/messages";

export type ClaudeCodeLookup =
  | { status: "checking" }
  | { status: "failed" }
  | { status: "found"; installation: ClaudeCodeInstallation }
  | { status: "missing" };

type ClaudeCodeOptions = { checkOnMount?: boolean };

type ClaudeCodeAnswer = {
  data: ClaudeCode | undefined;
  failed: boolean;
  looking: boolean;
};

function lookupOf({
  data,
  failed,
  looking,
}: ClaudeCodeAnswer): ClaudeCodeLookup {
  if (looking) {
    return { status: "checking" };
  }
  if (data !== undefined) {
    return data.installation === null
      ? { status: "missing" }
      : { status: "found", installation: data.installation };
  }
  return failed ? { status: "failed" } : { status: "checking" };
}

export function useClaudeCode({
  checkOnMount = false,
}: ClaudeCodeOptions = {}) {
  const query = useQuery({
    ...claudeCodeQuery(),
    refetchOnMount: checkOnMount ? "always" : true,
  });
  const [relaunched, setRelaunched] = useState(false);
  const lookup = lookupOf({
    data: query.data,
    failed: query.isError,
    looking: relaunched || (checkOnMount && !query.isFetchedAfterMount),
  });
  return {
    lookup,
    checkAgain: () => {
      setRelaunched(true);
      void query.refetch().finally(() => {
        setRelaunched(false);
      });
    },
  };
}

export function useAgentLaunchBlock(): string | null {
  const query = useQuery(claudeCodeQuery());
  const lookup = lookupOf({
    data: query.data,
    failed: query.isError,
    looking: false,
  });
  return lookup.status === "missing"
    ? MESSAGES["CLAUDE_CODE.MISSING"].text
    : null;
}

export function useClaudeModels() {
  return useQuery(claudeModelsQuery());
}
