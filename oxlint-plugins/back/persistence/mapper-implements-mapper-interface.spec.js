import { suite } from "../../kit/cases.js";
import { mapperImplementsMapperInterface as rule } from "./mapper-implements-mapper-interface.js";

const file = "packages/core/src/modules/planning/mappers/task/task.mapper.ts";
const missing = /implements no mapper interface from the DDD library/;
const voOnly = /MapperVO is the only mapper interface/;

suite(rule, {
  accepts: [
    {
      title: "The task mapper loads, saves and presents tasks behind Mapper",
      file,
      source: `import type { Mapper } from "@repo/core/libs/ddd/mapper.interface";
export class TaskMapper implements Mapper<Task, TaskRecord, TaskResponseDto> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
  toPersistence(task: Task): TaskRecord { return task.toRecord(); }
  toResponse(task: Task): TaskResponseDto { return new TaskResponseDto(task); }
}`,
    },
    {
      title: "The task status mapper only presents a value object",
      file,
      source: `import { MapperVO } from "@repo/core/libs/ddd/mapper.interface";
export class TaskStatusMapper implements MapperVO<TaskStatus, TaskStatusDto> {
  toResponse(status: TaskStatus): TaskStatusDto { return { label: status.label }; }
}`,
    },
    {
      title: "The task mapper implements Mapper renamed at import",
      file,
      source: `import { Mapper as DomainMapper } from "@repo/core/libs/ddd/mapper.interface";
export class TaskMapper implements DomainMapper<Task, TaskRecord, TaskResponseDto> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
    },
    {
      title: "The task mapper reaches Mapper through a type namespace",
      file,
      source: `import type * as ddd from "@repo/core/libs/ddd/mapper.interface";
export class TaskMapper implements ddd.Mapper<Task, TaskRecord, TaskResponseDto> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
    },
    {
      title: "The task mapper climbs to the DDD library with a relative path",
      file,
      source: `import { Mapper } from "../../../../libs/ddd/mapper.interface";
export class TaskMapper implements Mapper<Task, TaskRecord, TaskResponseDto> {
  toPersistence(task: Task): TaskRecord { return task.toRecord(); }
}`,
    },
    {
      title: "The task mapper only loads and saves, behind PersistenceMapper",
      file,
      source: `import { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
export class TaskMapper implements PersistenceMapper<Task, TaskRecord> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
  toPersistence(task: Task): TaskRecord { return task.toRecord(); }
}`,
    },
    {
      title: "A GitHub issue event translator lives under adapters",
      file: "packages/core/src/modules/planning/adapters/github/issue-event.mapper.ts",
      source: `export class IssueEventMapper {
  toDomain(raw: unknown) { return raw; }
}`,
    },
    {
      title: "An abstract task mapper base leaves toDomain to subclasses",
      file,
      source: `export abstract class BaseTaskMapper {
  abstract toDomain(record: TaskRecord): Task;
}`,
    },
    {
      title: "The task service has a toDomain of its own",
      file: "packages/core/src/modules/planning/task.service.ts",
      source: `export class TaskService {
  toDomain(record: TaskRecord) { return record; }
}`,
    },
  ],
  rejects: [
    {
      title: "The task mapper loads and saves tasks without any interface",
      file,
      source: `export class TaskMapper {
  toDomain(record: TaskRecord): Task { return new Task(record); }
  toPersistence(task: Task): TaskRecord { return task.toRecord(); }
}`,
      problems: [
        {
          says: /TaskMapper[\s\S]*'toDomain' and 'toPersistence'[\s\S]*implements no mapper interface from the DDD library/,
        },
      ],
    },
    {
      title: "The flow event mapper only shapes a tracing payload",
      file: "packages/core/src/modules/tracing/mappers/flow-event.mapper.ts",
      source: `export class FlowEventMapper {
  toQueuePayload(event: FlowEvent) { return { id: event.id }; }
}`,
      problems: [
        {
          says: /^FlowEventMapper implements no mapper interface from the DDD library/,
        },
      ],
    },
    {
      title: "The task mapper can only load tasks and names no interface",
      file,
      source: `export class TaskMapper {
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
      problems: [{ says: /'toDomain'/ }],
    },
    {
      title: "The task mapper implements a Mapper declared in the same file",
      file,
      source: `interface Mapper<A, B> {
  toDomain(b: B): A;
}
export class TaskMapper implements Mapper<Task, TaskRecord> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
      problems: 1,
    },
    {
      title:
        "The task status mapper loads from records while only being a MapperVO",
      file,
      source: `import { MapperVO } from "@repo/core/libs/ddd/mapper.interface";
export class TaskStatusMapper implements MapperVO<TaskStatus, TaskStatusDto> {
  toDomain(raw: string): TaskStatus { return new TaskStatus(raw); }
}`,
      problems: [
        {
          says: /TaskStatusMapper[\s\S]*MapperVO is the only mapper interface/,
        },
      ],
    },
    {
      title: "The task mapper takes Mapper from a planning module",
      file,
      source: `import { Mapper } from "@repo/core/modules/planning/mappers/mapper.interface";
export class TaskMapper implements Mapper<Task, TaskRecord, TaskResponseDto> {
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
      problems: 1,
    },
    {
      title: "The task status mapper imports MapperVO disguised as Mapper",
      file,
      source: `import { MapperVO as Mapper } from "@repo/core/libs/ddd/mapper.interface";
export class TaskStatusMapper implements Mapper<TaskStatus, TaskStatusDto> {
  toDomain(raw: string): TaskStatus { return new TaskStatus(raw); }
}`,
      problems: [{ says: voOnly }],
    },
    {
      title: "The task mapper only hooks into module init",
      file,
      source: `import { OnModuleInit } from "@nestjs/common";
export class TaskMapper implements OnModuleInit {
  onModuleInit() {}
  toDomain(record: TaskRecord): Task { return new Task(record); }
}`,
      problems: [{ says: missing }],
    },
    {
      title: "A nameless mapper class is the default export",
      file,
      source: `export default class {
  toPersistence(task: Task) { return task; }
}`,
      problems: [{ says: /anonymous/ }],
    },
  ],
});
