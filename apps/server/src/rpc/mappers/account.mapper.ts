import type { Account } from "@repo/server-contract/account.contract";

import type { Viewer } from "~/access/viewer";
import { GetAccountQuery } from "~/accounts/queries/get-account/get-account.query";
import type { GetAccountResponseDto } from "~/accounts/queries/get-account/get-account.response.dto";

export function toGetAccountQuery(viewer: Viewer): GetAccountQuery {
  return new GetAccountQuery({
    memberId: viewer.memberId,
    sessionId: viewer.sessionId,
  });
}

export function toAccount(account: GetAccountResponseDto): Account {
  return {
    member: account.member,
    organization: {
      id: account.organizationId,
      name: account.organizationName,
    },
    server: { url: account.serverUrl },
    deviceId: account.deviceId,
  };
}
