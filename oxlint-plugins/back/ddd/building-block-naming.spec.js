import { suite } from "../../kit/cases.js";
import { buildingBlockNaming as rule } from "./building-block-naming.js";
import { plantEmptyFiles } from "./disk-tree.js";

const domain = "core/modules/tasks/domain";
const inTree = plantEmptyFiles([
  `${domain}/task/task.aggregate.ts`,
  `${domain}/task/task.aggregate.stub.ts`,
  `${domain}/task/due-window.vo.ts`,
  `${domain}/task/task.types.ts`,
  `${domain}/task/checklist-item/checklist-item.entity.ts`,
  `${domain}/task/checklist-item/checklist-item.entity.stub.ts`,
  `${domain}/task/item/checklist-item.entity.ts`,
  `${domain}/priority-level/priority-level.vo.ts`,
  `${domain}/shared/time-budget.vo.ts`,
  `${domain}/shared/time-budget.entity.stub.ts`,
  `${domain}/backlog/backlog.types.ts`,
  `${domain}/backlog/backlog.stub.ts`,
  `${domain}/tasks.exceptions.ts`,
]);
const taskAggregate = inTree(`${domain}/task/task.aggregate.ts`);
const priorityLevel = inTree(`${domain}/priority-level/priority-level.vo.ts`);

suite(rule, {
  accepts: [
    {
      title: "an aggregate agrees on file, class, base, props and folder",
      file: taskAggregate,
      source:
        "type TaskProps = { title: string };\nexport class TaskAggregate extends Entity<TaskProps> {}",
    },
    {
      title: "a value object owns its folder and wraps a primitive",
      file: priorityLevel,
      source: "export class PriorityLevelVO extends ValueObject<string> {}",
    },
    {
      title: "a value object lives in the folder of its aggregate",
      file: inTree(`${domain}/task/due-window.vo.ts`),
      source:
        "export interface DueWindowProps { until: Date }\nexport class DueWindowVO extends ValueObject<DueWindowProps> {}",
    },
    {
      title: "a qualified props argument is not compared",
      file: priorityLevel,
      source:
        "export class PriorityLevelVO extends ValueObject<shapes.FlowProps> {}",
    },
    {
      title: "a type argument without the Props ending is not compared",
      file: priorityLevel,
      source: "export class PriorityLevelVO extends ValueObject<LevelShape> {}",
    },
    {
      title: "a types file exports only a type",
      file: inTree(`${domain}/task/task.types.ts`),
      source: "export type TaskStatus = 'open' | 'done';",
    },
    {
      title: "a dto file exports an EntityDto class",
      file: inTree("core/modules/tasks/api/comment.dto.ts"),
      source: "export class CommentEntityDto {}",
    },
    {
      title: "a plain file exports an AggregateDto class",
      file: inTree("core/modules/tasks/api/board.presenter.ts"),
      source: "export class BoardAggregateDto {}",
    },
    {
      title: "a value object outside modules is ignored",
      file: inTree("core/libs/clock/duration.vo.ts"),
      source: "export class Anything extends ValueObject<UnrelatedProps> {}",
    },
    {
      title: "an aggregate stub sits beside its aggregate",
      file: inTree(`${domain}/task/task.aggregate.stub.ts`),
      source: "export function draftTask() { return null; }",
    },
    {
      title: "an entity stub sits beside its entity in a child folder",
      file: inTree(
        `${domain}/task/checklist-item/checklist-item.entity.stub.ts`,
      ),
      source: "export const checklistItemStub = {};",
    },
    {
      title: "a stub doubles nothing that is a building block",
      file: inTree(`${domain}/backlog/backlog.stub.ts`),
      source: "export const backlogStub = {};",
    },
    {
      title: "every exception class ends in Exception",
      file: inTree(`${domain}/tasks.exceptions.ts`),
      source:
        "export class TaskLockedException extends Error {}\nexport class TaskClosedException extends Error {}",
    },
    {
      title: "a spec file is skipped entirely",
      file: inTree(`${domain}/task/task.aggregate.spec.ts`),
      source: "export class FakeEntity {}",
    },
    {
      title: "a class kept private in a types file is ignored",
      file: inTree(`${domain}/task/task.types.ts`),
      source: "class DraftAggregate {}\nexport const draft = DraftAggregate;",
    },
  ],
  rejects: [
    {
      title: "the class name is one letter away from the expected one",
      file: taskAggregate,
      source: "export class TaksAggregate extends Entity<TaskProps> {}",
      problems: [{ says: /TaksAggregate.*TaskAggregate/ }],
    },
    {
      title:
        "an anonymous default class gets a placeholder and the expected name",
      file: taskAggregate,
      source: "export default class extends Entity<TaskProps> {}",
      problems: [{ says: /unnamed class.*TaskAggregate/ }],
    },
    {
      title: "an aggregate extends ValueObject",
      file: taskAggregate,
      source: "export class TaskAggregate extends ValueObject<TaskProps> {}",
      problems: [{ says: /TaskAggregate.*\.aggregate\.ts.*has to be Entity/ }],
    },
    {
      title: "a qualified Entity base is not recognised",
      file: taskAggregate,
      source: "export class TaskAggregate extends ddd.Entity<TaskProps> {}",
      problems: [{ says: /has to be Entity/ }],
    },
    {
      title: "a value object takes the props of its neighbour",
      file: inTree(`${domain}/task/due-window.vo.ts`),
      source: "export class DueWindowVO extends ValueObject<TaskProps> {}",
      problems: [{ says: /DueWindowVO.*"TaskProps".*"DueWindowProps"/ }],
    },
    {
      title: "an entity sits in a child folder with a shorter name",
      file: inTree(`${domain}/task/item/checklist-item.entity.ts`),
      source:
        "export class ChecklistItemEntity extends Entity<ChecklistItemProps> {}",
      problems: [
        { says: /checklist-item\.entity\.ts.*"item".*"checklist-item"/ },
      ],
    },
    {
      title: "a value object shares a folder with neither itself nor a block",
      file: inTree(`${domain}/shared/time-budget.vo.ts`),
      source: "export class TimeBudgetVO extends ValueObject<number> {}",
      problems: [
        {
          says: /time-budget\.vo\.ts.*"shared".*not named "time-budget".*neither a \.entity\.ts nor a \.aggregate\.ts/,
        },
      ],
    },
    {
      title: "name, base and folder are all reported for one file",
      file: inTree(`${domain}/task/item/checklist-item.entity.ts`),
      source: "export class ItemEntity extends Base {}",
      problems: [
        { says: /"checklist-item"/ },
        { says: /ChecklistItemEntity/ },
        { says: /has to be Entity/ },
      ],
    },
    {
      title: "a building-block file exports two classes",
      file: taskAggregate,
      source:
        "export class TaskAggregate extends Entity<TaskProps> {}\nexport class TaskSummary {}",
      problems: [{ says: /task\.aggregate\.ts has 2 exported classes/ }],
    },
    {
      title: "a building-block file exports only a type",
      file: taskAggregate,
      source: "export type TaskProps = { title: string };",
      problems: [{ says: /task\.aggregate\.ts.*no class is exported/ }],
    },
    {
      title: "a types file exports an Aggregate-suffixed class",
      file: inTree(`${domain}/task/task.types.ts`),
      source: "export class DraftAggregate {}",
      problems: [{ says: /DraftAggregate.*"Aggregate".*task\.types\.ts/ }],
    },
    {
      title: "an entity class lives in a building-block file under database",
      file: inTree("core/modules/tasks/database/task-row.entity.ts"),
      source: "export default class TaskRowEntity {}",
      problems: [{ says: /TaskRowEntity.*"Entity".*task-row\.entity\.ts/ }],
    },
    {
      title: "exception classes lack the Exception ending",
      file: inTree(`${domain}/tasks.exceptions.ts`),
      source:
        "export class TaskLockError extends Error {}\nexport class Overdue extends Error {}",
      problems: [
        { says: /TaskLockError.*"TaskLockException"/ },
        { says: /Overdue.*"OverdueException"/ },
      ],
    },
    {
      title: "a bare stub sits beside an aggregate",
      file: inTree(`${domain}/task/task.stub.ts`),
      source: "export const taskStub = {};",
      problems: [
        {
          says: /task\.stub\.ts.*task\.aggregate\.ts.*task\.aggregate\.stub\.ts/,
        },
      ],
    },
    {
      title: "a stub declares entity while its sibling is an aggregate",
      file: inTree(`${domain}/task/task.entity.stub.ts`),
      source: "export const taskStub = {};",
      problems: [
        {
          says: /task\.entity\.stub\.ts.*"entity".*task\.aggregate\.ts.*task\.aggregate\.stub\.ts/,
        },
      ],
    },
  ],
});
