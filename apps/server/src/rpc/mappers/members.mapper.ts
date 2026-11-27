import type {
  DevicesSignedOut,
  MemberDirectory,
  Members,
} from "@repo/server-contract/members.contract";

import type { Viewer } from "~/access/viewer";
import { RemoveMemberCommand } from "~/accounts/commands/remove-member/remove-member.command";
import type { RemoveMemberResponseDto } from "~/accounts/commands/remove-member/remove-member.response.dto";
import { ResetPasswordCommand } from "~/accounts/commands/reset-password/reset-password.command";
import type { ResetPasswordResponseDto } from "~/accounts/commands/reset-password/reset-password.response.dto";
import { ListMemberDirectoryQuery } from "~/accounts/queries/list-member-directory/list-member-directory.query";
import type { ListMemberDirectoryResponseDto } from "~/accounts/queries/list-member-directory/list-member-directory.response.dto";
import { ListMembersQuery } from "~/accounts/queries/list-members/list-members.query";
import type { ListMembersResponseDto } from "~/accounts/queries/list-members/list-members.response.dto";

export function toListMembersQuery(): ListMembersQuery {
  return new ListMembersQuery();
}

export function toMembers(listed: ListMembersResponseDto): Members {
  return {
    members: listed.members.map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
      deviceCount: member.deviceCount,
    })),
  };
}

export function toListMemberDirectoryQuery(): ListMemberDirectoryQuery {
  return new ListMemberDirectoryQuery();
}

export function toMemberDirectory(
  listed: ListMemberDirectoryResponseDto,
): MemberDirectory {
  return {
    members: listed.members.map((member) => ({
      id: member.id,
      name: member.name,
    })),
  };
}

export function toRemoveMemberCommand(
  input: { memberId: string },
  viewer: Viewer,
): RemoveMemberCommand {
  return new RemoveMemberCommand({
    actorId: viewer.memberId,
    memberId: input.memberId,
  });
}

export function toResetPasswordCommand(
  input: { memberId: string },
  viewer: Viewer,
): ResetPasswordCommand {
  return new ResetPasswordCommand({
    actorId: viewer.memberId,
    memberId: input.memberId,
  });
}

export function toDevicesSignedOut(
  done: RemoveMemberResponseDto | ResetPasswordResponseDto,
): DevicesSignedOut {
  return { devicesSignedOut: done.devicesSignedOut };
}
