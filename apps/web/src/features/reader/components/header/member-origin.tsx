import { MemberAvatar } from "~/components/member-avatar";
import { ReadOnlyBadge } from "~/components/read-only-badge";
import { firstNameOf } from "~/lib/member-document";

export function MemberOrigin({ name }: { name: string }) {
  return (
    <>
      <span className="hidden shrink-0 @min-[520px]:inline">
        <MemberAvatar name={name} size="xs" />
      </span>
      <span className="hidden truncate @min-[520px]:inline">
        {`${firstNameOf(name)}'s session`}
      </span>
      <span className="hidden shrink-0 @min-[520px]:inline">
        <ReadOnlyBadge />
      </span>
    </>
  );
}
