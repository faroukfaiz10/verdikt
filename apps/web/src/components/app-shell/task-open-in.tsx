import { OpenInButton } from "~/components/open-in-button";
import { useOpenInTask } from "~/hooks/use-open-in-task";

export function TaskOpenIn({ taskId }: { taskId: string }) {
  const { items, menu, open } = useOpenInTask(taskId);
  return <OpenInButton items={items} menu={menu} onOpen={open} />;
}
