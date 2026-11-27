import type { Role } from "@repo/server-contract/access";

import type { AccessViewer } from "~/access/access.policy";

export interface Viewer extends AccessViewer {
  memberId: string;
  role: Role;
  sessionId: string;
}

export interface ViewerResolver {
  resolveViewer(headers: Headers): Promise<Viewer | null>;
}
