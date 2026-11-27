import {
  PERMISSIONS,
  type Permission,
  type Role,
} from "@repo/server-contract/access";

export const MEMBER_ACTIONS = ["list", "invite", "reset", "remove"] as const;

export type MemberAction = (typeof MEMBER_ACTIONS)[number];

export const ROLE_ACTIONS = {
  owner: MEMBER_ACTIONS,
  admin: MEMBER_ACTIONS,
  member: [],
} as const satisfies Record<Role, readonly MemberAction[]>;

export class RolePermissions {
  public of(role: Role): Permission[] {
    const actions: readonly MemberAction[] = ROLE_ACTIONS[role];
    return PERMISSIONS.filter((permission) =>
      actions.some((action) => `member:${action}` === permission),
    );
  }
}
