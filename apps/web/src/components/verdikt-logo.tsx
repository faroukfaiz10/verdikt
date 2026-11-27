import { cn } from "~/lib/cn";

type VerdiktLogoProps = { size: "md" | "lg" };

const SIZE_CLASSES = {
  md: { mark: "size-10 rounded-lg", glyph: "size-6" },
  lg: { mark: "size-11 rounded-[22%]", glyph: "size-6.5" },
} as const;

export function VerdiktLogo({ size }: VerdiktLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center bg-foreground text-background",
        SIZE_CLASSES[size].mark,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className={SIZE_CLASSES[size].glyph}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 6l7 13 7-13" />
      </svg>
    </span>
  );
}
