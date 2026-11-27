import type { ScriptRun } from "@repo/sdk";
import { LoaderCircle, RotateCw } from "lucide-react";

import { Banner } from "~/components/ui/banner";
import { HowScriptsWork } from "~/features/task-work/components/how-scripts-work";
import { scriptMessages } from "~/features/task-work/lib/script-end";
import { MESSAGES } from "~/lib/messages";
import { scriptFileName } from "~/lib/script-file";

type LaunchBarProps = {
  run: ScriptRun;
  onRunAgain: () => void;
  newConversation?: React.ReactNode;
};

export function LaunchBar({
  run,
  onRunAgain,
  newConversation,
}: LaunchBarProps) {
  if (run.state.status === "running") {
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
        title={MESSAGES["SCRIPT.RUNNING"].text.replace(
          "{file}",
          scriptFileName(run),
        )}
        aside={<HowScriptsWork />}
      />
    );
  }
  const failed = MESSAGES[scriptMessages(run.script).failed];
  return (
    <Banner
      tone="destructive"
      role="alert"
      edge="bottom"
      icon={
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-destructive"
        />
      }
      title={failed.text}
      detail={failed.detail}
      aside={
        <>
          <HowScriptsWork />
          {newConversation}
        </>
      }
      actions={[
        {
          label: newConversation === undefined ? failed.action : "Retry",
          icon: <RotateCw aria-hidden="true" />,
          onClick: onRunAgain,
        },
      ]}
    />
  );
}
