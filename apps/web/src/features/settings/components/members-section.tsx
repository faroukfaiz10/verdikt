import type { Member } from "@repo/sdk";
import { UserPlus } from "lucide-react";
import { useRef } from "react";

import { PageSection } from "~/components/app-shell/page";
import type { ConfirmFocus } from "~/components/confirm-dialog";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { MemberRow } from "~/features/settings/components/member-row";
import { neighboursOf } from "~/features/settings/lib/neighbours";
import { MESSAGES } from "~/lib/messages";
import { formatCount } from "~/lib/number-format";

type MembersSectionProps = {
  members: Member[] | undefined;
  failed: boolean;
  organisation: string;
  onInvite: (opener: HTMLElement) => void;
  onReset: (member: Member, opener: HTMLElement | null) => void;
  onRemove: (member: Member, focus: ConfirmFocus) => void;
};

export function MembersSection({
  members,
  failed,
  organisation,
  onInvite,
  onReset,
  onRemove,
}: MembersSectionProps) {
  const actions = useRef(new Map<string, HTMLButtonElement>());
  const invite = useRef<HTMLButtonElement>(null);

  const focusAfterRemoving = (list: Member[], member: Member): void => {
    const next = neighboursOf(list, member)
      .map(({ id }) => actions.current.get(id))
      .find((button) => button !== undefined);
    (next ?? invite.current)?.focus();
  };

  return (
    <div className="mt-8">
      <PageSection
        title="Members"
        titleRole="group"
        description={
          members === undefined ? undefined : (
            <span className="tabular-nums">{formatCount(members.length)}</span>
          )
        }
        action={
          <Button
            ref={invite}
            variant="outline"
            size="sm"
            onClick={(event) => {
              onInvite(event.currentTarget);
            }}
          >
            <UserPlus aria-hidden="true" />
            Invite
          </Button>
        }
      >
        {members === undefined ? (
          <p
            role={failed ? "alert" : "status"}
            className="py-2 text-body-muted"
          >
            {failed
              ? MESSAGES["MEMBERS.NOT_LOADED"].text
              : MESSAGES["MEMBERS.LOADING"].text}
          </p>
        ) : (
          <>
            <Card size="list">
              <ul className="divide-y">
                {members.map((member) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    organisation={organisation}
                    actionsRef={(button) => {
                      if (button === null) {
                        actions.current.delete(member.id);
                      } else {
                        actions.current.set(member.id, button);
                      }
                    }}
                    onReset={(chosen) => {
                      onReset(chosen, actions.current.get(chosen.id) ?? null);
                    }}
                    onRemove={(chosen) => {
                      onRemove(chosen, {
                        opener: actions.current.get(chosen.id) ?? null,
                        moveOn: () => {
                          focusAfterRemoving(members, chosen);
                        },
                      });
                    }}
                  />
                ))}
              </ul>
            </Card>
            <p className="mt-2 text-note-muted">
              Removing a member signs them out of every device at once. Their
              documents stay.
            </p>
          </>
        )}
      </PageSection>
    </div>
  );
}
