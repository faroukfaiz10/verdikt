import { join, posix } from "node:path";

import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { WRITING_SUFFIX } from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.constants";
import type {
  MemberDocumentCopyPlace,
  MemberDocumentCopyTask,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.port";

const ONE_SEGMENT = /^[^/\\]+$/u;

function refuse(): never {
  throw new ArgumentInvalidException(
    "a member document copy path leaves the copies folder",
  );
}

function isOneSegment(name: string): boolean {
  return ONE_SEGMENT.test(name) && name !== "." && name !== "..";
}

export function taskFolderOf(
  root: string,
  { orgId, taskId }: MemberDocumentCopyTask,
): string {
  if (!isOneSegment(orgId) || !isOneSegment(taskId)) {
    refuse();
  }
  return join(root, orgId, taskId);
}

export function copyFileOf(
  root: string,
  place: MemberDocumentCopyPlace,
): string {
  const folder = taskFolderOf(root, place);
  const segments = place.file.split("/");
  if (
    place.file.includes("\\") ||
    posix.isAbsolute(place.file) ||
    !segments.every(isOneSegment) ||
    segments.at(-1)?.endsWith(WRITING_SUFFIX) === true
  ) {
    refuse();
  }
  return join(folder, ...segments);
}
