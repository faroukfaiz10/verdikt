import { suite } from "../../kit/cases.js";
import { mapperToDomainReturnsConstruction as rule } from "./mapper-to-domain-returns-construction.js";

const file = "packages/core/src/modules/flows/mappers/flow/flow.mapper.ts";
const inMapper = (members) => `export class FlowMapper {\n${members}\n}`;

suite(rule, {
  accepts: [
    {
      title: "The flow mapper builds the flow with new and returns it at once",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return new FlowAggregate({ id: record.id, name: record.name });
  }`),
    },
    {
      title: "The flow mapper rehydrates the flow in its return",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return FlowAggregate.rehydrate({ id: record.id });
  }`),
    },
    {
      title:
        "Schedule and labels are prepared and adjusted before the flow is built",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const schedule = FlowSchedule.parse(record.schedule);
    const labels = {};
    labels.owner = record.owner;
    schedule.normalise();
    return new FlowAggregate({ id: record.id, schedule, labels });
  }`),
    },
    {
      title: "Steps become value objects in a local before the flow is built",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const steps = record.steps.map((step) => FlowStep.fromRecord(step));
    return new FlowAggregate({ id: record.id, steps });
  }`),
    },
    {
      title: "The flow is built through a namespace and cast on return",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return new flows.FlowAggregate({ id: record.id }) as FlowAggregate;
  }`),
    },
    {
      title: "Archived, paused and live flows each come back freshly built",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    if (record.archived) return ArchivedFlow.fromRecord(record);
    return record.paused ? PausedFlow.rehydrate(record) : new FlowAggregate({ id: record.id });
  }`),
    },
    {
      title: "A step id callback returns inside toDomain",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const stepIds = record.steps.map((step) => {
      return step.id;
    });
    return new FlowAggregate({ id: record.id, stepIds });
  }`),
    },
    {
      title: "The response DTO is filled in after being built",
      file,
      source: inMapper(`  toResponse(flow: FlowAggregate) {
    const dto = new FlowResponseDto();
    dto.setName(flow.name);
    return dto;
  }`),
    },
    {
      title: "toDomain is an arrow field that builds the flow directly",
      file,
      source: inMapper(
        "  toDomain = (record: FlowRecord) => new FlowAggregate({ id: record.id });",
      ),
    },
    {
      title: "toDomain is a function field that rehydrates the flow",
      file,
      source: inMapper(`  toDomain = function (record: FlowRecord) {
    return FlowAggregate.rehydrate({ id: record.id });
  };`),
    },
    {
      title: "The flow service pauses a flow it has just built",
      file: "packages/core/src/modules/flows/flow.service.ts",
      source: `export class FlowService {
  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    flow.pause();
    return flow;
  }
}`,
    },
  ],
  rejects: [
    {
      title: "A paused record makes the mapper pause the freshly built flow",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    if (record.pausedAt) {
      flow.pause(record.pausedAt);
    }
    return flow;
  }`),
      problems: [
        { says: /FlowMapper\.toDomain invokes a method of 'flow'/, line: 5 },
      ],
    },
    {
      title: "The title is written into the rehydrated flow's props",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = FlowAggregate.rehydrate({ id: record.id });
    flow.props.title = record.title;
    return flow;
  }`),
      problems: [{ says: /assigns into 'flow'/ }],
    },
    {
      title: "The flow loses a retry and its draft after construction",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    flow.props.retries--;
    delete flow.props.draft;
    return flow;
  }`),
      problems: [
        { says: /increments or decrements a field of 'flow'/ },
        { says: /deletes a field from 'flow'/ },
      ],
    },
    {
      title: "A first step is pushed onto the steps read from the built flow",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    flow.getProps().steps.push(record.firstStep);
    return flow;
  }`),
      problems: 1,
    },
    {
      title: "Each record step is added to the built flow from a callback",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    record.steps.forEach((step) => flow.addStep(step));
    return flow;
  }`),
      problems: [{ says: /invokes a method of 'flow'/ }],
    },
    {
      title: "The built flow is parked in a local before being returned",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    return flow;
  }`),
      problems: [
        { says: /FlowMapper\.toDomain stores the built entity in 'flow'/ },
      ],
    },
    {
      title: "The mapper hands the raw flow record back",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return record;
  }`),
      problems: [
        {
          says: /FlowMapper\.toDomain hands back something other than a freshly built entity/,
        },
      ],
    },
    {
      title: "The flow comes from an assemble helper through a local",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = this.assemble(record);
    return flow;
  }`),
      problems: [{ says: /freshly built entity/ }],
    },
    {
      title: "A flow factory instance makes the flow",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return flowFactory.make(record);
  }`),
      problems: 1,
    },
    {
      title: "Only the value of a freshly created flow name is returned",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    return FlowName.create(record.name).value;
  }`),
      problems: 1,
    },
    {
      title: "An arrow field pauses the flow it built",
      file,
      source: inMapper(`  toDomain = (record: FlowRecord) => {
    const flow = new FlowAggregate({ id: record.id });
    flow.pause();
    return flow;
  };`),
      problems: [{ says: /invokes a method of 'flow'/ }],
    },
    {
      title: "An arrow field delegates to the assemble helper",
      file,
      source: inMapper(
        "  toDomain = (record: FlowRecord) => this.assemble(record);",
      ),
      problems: [{ says: /freshly built entity/ }],
    },
    {
      title:
        "A flow paused once is returned from the archived branch and at the end",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    flow.pause();
    if (record.archived) return flow;
    return flow;
  }`),
      problems: [
        { says: /invokes a method of 'flow'/, line: 4 },
        { says: /invokes a method of 'flow'/, line: 4 },
      ],
    },
    {
      title:
        "An untouched flow local is returned from the archived branch and at the end",
      file,
      source: inMapper(`  toDomain(record: FlowRecord) {
    const flow = new FlowAggregate({ id: record.id });
    if (record.archived) return flow;
    return flow;
  }`),
      problems: [
        { says: /stores the built entity in 'flow'/, line: 4 },
        { says: /stores the built entity in 'flow'/, line: 5 },
      ],
    },
    {
      title: "A nameless mapper class returns the record",
      file,
      source: `export const mapper = class {
  toDomain(record: FlowRecord) {
    return record;
  }
};`,
      problems: [{ says: /anonymous/ }],
    },
  ],
});
