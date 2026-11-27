import type {
  MemberDocumentPathInput,
  SharedFolder,
  SharedFolders,
} from "@repo/sdk";
import { useQuery } from "@tanstack/react-query";

import {
  memberDocumentPathQuery,
  sharedFoldersQuery,
} from "~/lib/host-queries";

const NO_FOLDERS: ReadonlyMap<string, SharedFolder> = new Map();

const NO_DOCUMENT: MemberDocumentPathInput = { taskId: "", path: "" };

function byTaskId(shared: SharedFolders): ReadonlyMap<string, SharedFolder> {
  return new Map(shared.folders.map((folder) => [folder.taskId, folder]));
}

export function useSharedFolders(): ReadonlyMap<string, SharedFolder> {
  const query = useQuery({ ...sharedFoldersQuery(), select: byTaskId });
  return query.data ?? NO_FOLDERS;
}

export function useMemberDocumentPath(
  document: MemberDocumentPathInput | null,
): string | null {
  const query = useQuery({
    ...memberDocumentPathQuery(document ?? NO_DOCUMENT),
    enabled: document !== null,
    refetchOnWindowFocus: false,
  });
  return document === null ? null : (query.data?.path ?? null);
}
