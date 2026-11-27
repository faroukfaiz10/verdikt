import { join } from "node:path";

export type ConversationFiles = {
  file: string;
  folder: string;
  toolResult: string;
  copies: string;
  manifest: string;
};

export function conversationFilesOf(place: {
  home: string;
  worktree: string;
  userData: string;
  sessionId: string;
  conversationId: string;
}): ConversationFiles {
  const project = join(
    place.home,
    ".claude",
    "projects",
    place.worktree.replaceAll(/[^a-zA-Z0-9]/gu, "-"),
  );
  const copies = join(place.userData, "conversations", place.sessionId);
  return {
    file: join(project, `${place.conversationId}.jsonl`),
    folder: join(project, place.conversationId),
    toolResult: join(project, place.conversationId, "tool-results", "fake.txt"),
    copies,
    manifest: join(copies, "manifest.json"),
  };
}
