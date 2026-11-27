import { Copy, Link2, type LucideIcon } from "lucide-react";

import { useCachedDocumentListed } from "~/api/document.queries";
import { useServer } from "~/api/server.queries";
import { useCachedWorktreePath } from "~/api/task-list.queries";
import { useMemberDocumentPath } from "~/api/team.queries";
import { buildDocUrl } from "~/lib/doc-link";
import { ownDocumentPath } from "~/lib/doc-path";
import { type Message, messageOf } from "~/lib/messages";
import { notify } from "~/lib/notify";
import { type SharingPause, sharingPauseOf } from "~/lib/sharing-pause";

export type CopyChoice = {
  kind: "link" | "path";
  label: string;
  icon: LucideIcon;
  copy: () => Promise<void>;
  disabledReason: Message | null;
};

export type DocumentCopyTarget = {
  taskId: string;
  path: string;
  ofMember: boolean;
  shown: boolean;
};

type CopyKind = CopyChoice["kind"];

const SHOWN_AS: Record<
  CopyKind,
  Pick<CopyChoice, "kind" | "label" | "icon">
> = {
  link: { kind: "link", label: "Copy link", icon: Link2 },
  path: { kind: "path", label: "Copy path", icon: Copy },
};

const NO_CHOICES: readonly CopyChoice[] = [];

function copiesNothing(): Promise<void> {
  return Promise.resolve();
}

function pausedReason(pause: SharingPause): Message {
  return pause.outdated === "app"
    ? messageOf("DOC_LINK.COPY_PAUSED_APP", {
        neededVersion: pause.neededVersion,
      })
    : messageOf("DOC_LINK.COPY_PAUSED_SERVER", {
        neededVersion: pause.neededVersion,
        organisation: pause.organisation,
      });
}

function written(text: string): Promise<boolean> {
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  );
}

async function copyLink(url: string): Promise<void> {
  if (await written(url)) {
    notify("DOC_LINK.COPIED", { link: url });
  } else {
    notify("DOC_LINK.NOT_COPIED");
  }
}

async function copyPath(path: string): Promise<void> {
  if (await written(path)) {
    notify("DOC_PATH.COPIED", { path });
  } else {
    notify("DOC_PATH.NOT_COPIED");
  }
}

function useShared({ taskId, path, ofMember }: DocumentCopyTarget): boolean {
  const listed = useCachedDocumentListed(ofMember ? null : taskId, path);
  return ofMember || listed;
}

function useLinkChoice(target: DocumentCopyTarget): CopyChoice | null {
  const connection = useServer().data?.connection ?? null;
  const shared = useShared(target);
  if (connection === null || !shared) {
    return null;
  }
  const pause = sharingPauseOf(connection);
  if (pause !== null) {
    return {
      ...SHOWN_AS.link,
      copy: copiesNothing,
      disabledReason: pausedReason(pause),
    };
  }
  const { taskId, path } = target;
  const url = buildDocUrl({ server: connection.server.origin, taskId, path });
  if (url === null) {
    return null;
  }
  return { ...SHOWN_AS.link, copy: () => copyLink(url), disabledReason: null };
}

function useAbsolutePath({
  taskId,
  path,
  ofMember,
  shown,
}: DocumentCopyTarget): string | null {
  const root = useCachedWorktreePath(ofMember ? null : taskId);
  const memberCopy = useMemberDocumentPath(
    ofMember && shown ? { taskId, path } : null,
  );
  return ofMember ? memberCopy : ownDocumentPath(root, path);
}

function pathChoiceOf(absolute: string | null): CopyChoice | null {
  return absolute === null
    ? null
    : {
        ...SHOWN_AS.path,
        copy: () => copyPath(absolute),
        disabledReason: null,
      };
}

export function useDocumentCopy(
  target: DocumentCopyTarget,
): readonly CopyChoice[] {
  const link = useLinkChoice(target);
  const path = pathChoiceOf(useAbsolutePath(target));
  if (link === null && path === null) {
    return NO_CHOICES;
  }
  return [link, path].filter((choice) => choice !== null);
}
