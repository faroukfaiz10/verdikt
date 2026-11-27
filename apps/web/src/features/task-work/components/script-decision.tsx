import type { ScriptRun } from "@repo/sdk";
import { useEffect, useEffectEvent } from "react";

import { LoadingIndicator } from "~/components/loading-indicator";
import { ScriptNotRun } from "~/features/task-work/components/script-not-run";
import { ScriptTrustDialog } from "~/features/task-work/components/script-trust-dialog";
import type { ScriptActions } from "~/features/task-work/hooks/use-script-actions";

type ScriptDecisionProps = {
  run: ScriptRun;
  readAt: number;
  actions: ScriptActions;
};

export function ScriptDecision({ run, readAt, actions }: ScriptDecisionProps) {
  const { question } = run.state;
  if (run.state.status !== "waiting") {
    return (
      <ScriptNotRun run={run} waiting={false} onReview={actions.runAgain} />
    );
  }
  if (question === null) {
    return <ReadAgain key={readAt} onReadAgain={actions.runAgain} />;
  }
  return (
    <>
      <ScriptNotRun run={run} waiting onReview={actions.runAgain} />
      <ScriptTrustDialog
        run={run}
        question={question}
        onTrust={() => {
          actions.trust(question.fingerprint);
        }}
        onDecline={actions.decline}
      />
    </>
  );
}

function ReadAgain({ onReadAgain }: { onReadAgain: () => void }) {
  const readAgain = useEffectEvent(onReadAgain);
  useEffect(() => {
    readAgain();
  }, []);
  return <LoadingIndicator />;
}
