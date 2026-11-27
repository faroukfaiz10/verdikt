import type { TaskResponseDto } from "@repo/core/modules/task/task.service";

export interface RestoredTaskResponseDto {
  task: TaskResponseDto;
  sessionId: string | null;
}
