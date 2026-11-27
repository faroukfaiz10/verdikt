import { TaskStateDot } from "~/components/task-state-dot";
import { Banner } from "~/components/ui/banner";
import { MESSAGES } from "~/lib/messages";

export function OffBar() {
  return (
    <Banner
      tone="muted"
      role="status"
      edge="bottom"
      icon={<TaskStateDot state="off" />}
      title={MESSAGES["TASK.OFF"].text}
    />
  );
}
