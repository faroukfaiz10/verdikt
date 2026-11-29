import { cn } from "~/lib/cn";

type VerdiktLogoProps = { size: "md" | "lg" };

const SIZE_CLASSES = { md: "size-10", lg: "size-11" } as const;

export function VerdiktLogo({ size }: VerdiktLogoProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn("shrink-0", SIZE_CLASSES[size])}
    >
      <g transform="translate(6.17 82)">
        <path
          className="fill-foreground"
          d="M24.53 0 2.1 -64H16.67L26.89 -33.12Q28.74 -27.28 30.63 -20.25Q32.52 -13.23 34.62 -4.9H31.79Q33.85 -13.32 35.65 -20.3Q37.46 -27.28 39.22 -33.12L49.1 -64H63.57L41.66 0Z"
        />
        <circle className="fill-brand" cx="76.07" cy="-9.5" r="9.5" />
      </g>
    </svg>
  );
}
