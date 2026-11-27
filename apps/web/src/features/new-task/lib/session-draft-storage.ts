const STORAGE_KEY = "verdikt:new-session-drafts";

const KEPT_SESSION_DRAFTS = 50;

export type SessionDrafts = ReadonlyMap<string, string>;

function isDraftEntry(entry: unknown): entry is [string, string] {
  return (
    Array.isArray(entry) &&
    entry.length === 2 &&
    typeof entry[0] === "string" &&
    typeof entry[1] === "string" &&
    entry[1] !== ""
  );
}

export function readSessionDrafts(): SessionDrafts {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    if (!Array.isArray(stored)) {
      return new Map();
    }
    return new Map(stored.filter(isDraftEntry).slice(-KEPT_SESSION_DRAFTS));
  } catch {
    return new Map();
  }
}

export function writeSessionDrafts(drafts: SessionDrafts): void {
  try {
    if (drafts.size === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...drafts]));
    }
  } catch {
    return;
  }
}

export function withSessionDraft(
  drafts: SessionDrafts,
  draft: { taskId: string; text: string },
): SessionDrafts {
  const next = new Map(drafts);
  next.delete(draft.taskId);
  if (draft.text !== "") {
    next.set(draft.taskId, draft.text);
  }
  return new Map([...next].slice(-KEPT_SESSION_DRAFTS));
}
