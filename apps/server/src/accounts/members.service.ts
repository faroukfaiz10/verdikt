import { Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { ROLES } from "@repo/server-contract/access";

import {
  AccountRepository,
  type MemberWithDevices,
} from "~/accounts/database/account.repository";
import { MemberNotFoundException } from "~/accounts/domain/accounts.exceptions";
import type { MemberEntity } from "~/accounts/domain/member/member.entity";
import { PasswordRemoval } from "~/auth/password-removal";

export interface MemberAction {
  actorId: string;
  memberId: string;
}

function byRoleThenArrival(
  left: MemberWithDevices,
  right: MemberWithDevices,
): number {
  return (
    ROLES.indexOf(left.member.role) - ROLES.indexOf(right.member.role) ||
    left.member.joinedAt.getTime() - right.member.joinedAt.getTime() ||
    (left.member.id < right.member.id ? -1 : 1)
  );
}

function byNameThenId(left: MemberEntity, right: MemberEntity): number {
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;
  return left.id < right.id ? -1 : 1;
}

@Injectable()
export class MembersService {
  public constructor(
    private readonly accounts: AccountRepository,
    private readonly clock: ClockService,
  ) {}

  public async list(): Promise<MemberWithDevices[]> {
    const members = await this.accounts.listMembers(this.clock.now());
    return members.toSorted(byRoleThenArrival);
  }

  public async directory(): Promise<MemberEntity[]> {
    const members = await this.accounts.listMembers(this.clock.now());
    return members.map(({ member }) => member).toSorted(byNameThenId);
  }

  public async remove(action: MemberAction): Promise<number> {
    const at = this.clock.now();
    await this.actionable(action);
    const devicesSignedOut = await this.accounts.removeMember({
      memberId: action.memberId,
      at,
    });
    if (devicesSignedOut === null) {
      throw new MemberNotFoundException();
    }
    return devicesSignedOut;
  }

  public async resetPassword(action: MemberAction): Promise<number> {
    const at = this.clock.now();
    await this.actionable(action);
    const devicesSignedOut = await this.accounts.resetPassword({
      memberId: action.memberId,
      at,
      removal: new PasswordRemoval(at),
    });
    if (devicesSignedOut === null) {
      throw new MemberNotFoundException();
    }
    return devicesSignedOut;
  }

  public async actionable({
    actorId,
    memberId,
  }: MemberAction): Promise<MemberEntity> {
    const member = await this.accounts.findMember(memberId);
    if (member === null) {
      throw new MemberNotFoundException();
    }
    const refusal = member.refusalFor(actorId);
    if (refusal !== null) {
      throw refusal;
    }
    return member;
  }
}
