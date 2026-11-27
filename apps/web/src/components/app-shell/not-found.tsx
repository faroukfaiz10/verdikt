import { Link } from "@tanstack/react-router";

import { StatusCard } from "~/components/status-card";
import { Button } from "~/components/ui/button";
import { CardFooter } from "~/components/ui/card";

export function NotFound() {
  return (
    <StatusCard
      title="Page not found"
      description="There is nothing at this address."
    >
      <CardFooter>
        <Button asChild>
          <Link to="/">Go to the home page</Link>
        </Button>
      </CardFooter>
    </StatusCard>
  );
}
