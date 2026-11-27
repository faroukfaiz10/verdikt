import { LoaderCircle } from "lucide-react";

import { Banner } from "~/components/ui/banner";
import { MESSAGES } from "~/lib/messages";

export function WakingBar() {
  return (
    <Banner
      tone="muted"
      role="status"
      edge="bottom"
      icon={
        <LoaderCircle
          aria-hidden="true"
          className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-pulse!"
        />
      }
      title={MESSAGES["SESSION.WAKING"].text}
    />
  );
}
