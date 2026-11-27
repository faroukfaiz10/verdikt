import type { FakeServerScript } from "@repo/core/modules/server/adapters/server-api/fake-server-api.schema";
import type { AcceptAccessLinkInput } from "@repo/core/modules/server/adapters/server-api/server-api.port";

export type Account = FakeServerScript["accounts"][number];

export type ScriptedAccessLink = FakeServerScript["links"][number];

export interface Acceptance {
  script: FakeServerScript;
  link: ScriptedAccessLink;
  input: AcceptAccessLinkInput;
}

export type ScriptedMember = FakeServerScript["members"][number];

export interface IssuedLink extends ScriptedAccessLink {
  id: string;
}

export interface Granted {
  script: FakeServerScript;
  account: Account;
}

export interface Aimed extends Granted {
  member: ScriptedMember;
}
