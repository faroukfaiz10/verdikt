import type { LinkKind, LinkState } from "@repo/server-contract/links.contract";

export interface InspectLinkResponseDto {
  kind: LinkKind;
  state: LinkState;
  organizationName: string;
  serverUrl: string;
  invitedBy: string | null;
  email: string | null;
}
