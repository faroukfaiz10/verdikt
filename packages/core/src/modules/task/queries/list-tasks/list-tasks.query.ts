import { Query } from "@nestjs/cqrs";
import type { ListTasksResponseDto } from "@repo/core/modules/task/queries/list-tasks/list-tasks.response.dto";

export class ListTasksQuery extends Query<ListTasksResponseDto> {}
