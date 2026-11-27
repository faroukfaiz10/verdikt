import { useParams } from "@tanstack/react-router";

import { KeptScreen } from "~/features/terminal/components/kept-screen";

export function KeptScreenContainer() {
  const { sessionId } = useParams({
    from: "/_app/tasks/$taskId/sessions/$sessionId",
  });
  return <KeptScreen place={sessionId} />;
}
