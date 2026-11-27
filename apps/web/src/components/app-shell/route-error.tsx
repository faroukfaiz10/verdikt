import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";

import { StatusCard } from "~/components/status-card";
import { Button } from "~/components/ui/button";
import { CardFooter } from "~/components/ui/card";
import { MESSAGES } from "~/lib/messages";

const NOT_LOADED = MESSAGES["PAGE.NOT_LOADED"];

export function RouteError() {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  return (
    <StatusCard title={NOT_LOADED.text} description={NOT_LOADED.detail}>
      <CardFooter>
        <Button
          onClick={() => {
            queryErrorResetBoundary.reset();
            void router.invalidate();
          }}
        >
          {NOT_LOADED.action}
        </Button>
      </CardFooter>
    </StatusCard>
  );
}
