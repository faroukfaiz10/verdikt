import type { SessionStatus } from "@repo/sdk";

export type StatusRole = "muted" | "strong" | "warning" | "danger";

type TitleEmphasis = "none" | "raised" | "bold";

type SessionStatusLook = {
  label: string | null;
  role: StatusRole;
  title: TitleEmphasis;
  needsYou: boolean;
};

export const SESSION_STATUS_LOOK: Record<SessionStatus, SessionStatusLook> = {
  idle: { label: null, role: "muted", title: "none", needsYou: false },
  working: { label: "Working", role: "muted", title: "none", needsYou: false },
  unread: { label: "Unread", role: "strong", title: "bold", needsYou: true },
  "needs-input": {
    label: "Needs input",
    role: "warning",
    title: "raised",
    needsYou: true,
  },
  failed: { label: "Failed", role: "danger", title: "none", needsYou: true },
};
