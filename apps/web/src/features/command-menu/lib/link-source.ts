import { FileCodeCorner, FileText, Link2Off } from "lucide-react";

import type { MenuGroup } from "~/features/command-menu/lib/commands";
import type { Label, MenuItem } from "~/features/command-menu/lib/sources";
import {
  type DocLink,
  docLinkArrival,
  type DocLinkFound,
  type DocLinkTarget,
} from "~/lib/doc-link";
import { type Message, messageOf } from "~/lib/messages";

type Refusal = Exclude<DocLinkTarget, DocLinkFound | "pending">;

const HEADING = "Verdikt link";

function plain(text: string): Label {
  return { text, marks: [] };
}

function nameOf(path: string): string {
  return path.split("/").at(-1) ?? path;
}

function reasonOf(refusal: Refusal): Message {
  if (refusal === "unreadable") {
    return messageOf("DOC_LINK.UNREADABLE");
  }
  switch (refusal.kind) {
    case "solo":
      return messageOf("DOC_LINK.SOLO");
    case "paused":
      return messageOf("DOC_LINK.PAUSED");
    case "not-found":
      return messageOf("DOC_LINK.NOT_FOUND");
  }
}

function refusedRow(refusal: Refusal): MenuItem {
  const reason = reasonOf(refusal);
  return {
    id: "link",
    icon: Link2Off,
    name: plain(reason.text),
    context: plain(reason.detail ?? ""),
    end: null,
    disabled: true,
    faded: false,
    run: () => Promise.resolve("stayed"),
  };
}

function foundRow(link: DocLink, found: DocLinkFound): MenuItem {
  return {
    id: "link",
    icon: link.path.toLowerCase().endsWith(".html") ? FileCodeCorner : FileText,
    name: plain(nameOf(link.path)),
    context: plain(
      found.owner === null
        ? found.taskTitle
        : `${found.owner.name} · ${found.taskTitle}`,
    ),
    end: { kind: "action", text: "Open document" },
    disabled: false,
    faded: false,
    run: ({ go }) => go(docLinkArrival(link, found)),
  };
}

export function linkGroup(link: DocLink, target: DocLinkTarget): MenuGroup {
  if (target === "pending") {
    return { key: "link", heading: HEADING, items: [] };
  }
  return {
    key: "link",
    heading: HEADING,
    items: [
      target !== "unreadable" && target.kind === "found"
        ? foundRow(link, target)
        : refusedRow(target),
    ],
  };
}
