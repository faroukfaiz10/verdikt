import { LoaderCircle } from "lucide-react";

import { cn } from "~/lib/cn";

type UploadingSpinnerProps = {
  className?: string;
};

export function UploadingSpinner({ className }: UploadingSpinnerProps) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn(
        "shrink-0 animate-spin motion-reduce:animate-pulse!",
        className,
      )}
    />
  );
}
