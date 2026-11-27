type AvatarSize = "default" | "sm" | "xs";

type MemberAvatarProps = { name: string; size?: AvatarSize };

const SIZES: Record<AvatarSize, string> = {
  default: "size-7",
  sm: "size-5",
  xs: "size-4",
};

export function MemberAvatar({ name, size = "default" }: MemberAvatarProps) {
  return (
    <span
      aria-hidden="true"
      data-slot="member-avatar"
      data-size={size}
      className={`flex shrink-0 items-center justify-center rounded-full bg-muted text-avatar ${SIZES[size]}`}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
