import type { TaskResponseDto } from "@repo/core/modules/task/mappers/task.response.dto";

export type {
  TaskResponseDto as ListTasksTaskDto,
  TaskSessionResponseDto as ListTasksSessionDto,
  TaskWorktreeResponseDto as ListTasksWorktreeDto,
} from "@repo/core/modules/task/mappers/task.response.dto";

export interface ListTasksResponseDto {
  tasks: TaskResponseDto[];
}
