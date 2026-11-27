import { suite } from "../../kit/cases.js";
import { plantEmptyFiles } from "./disk-tree.js";
import { noAggregateInProps as rule } from "./no-aggregate-in-props.js";

const domain = "app/modules/flows/domain";
const inTree = plantEmptyFiles([
  `${domain}/flow/flow.aggregate.ts`,
  `${domain}/flow/flow.types.ts`,
  `${domain}/trigger/trigger.vo.ts`,
  `${domain}/trigger/trigger.types.ts`,
]);
const flowTypes = inTree(`${domain}/flow/flow.types.ts`);
const flowAggregate = inTree(`${domain}/flow/flow.aggregate.ts`);
const importAgent =
  "import { AgentAggregate } from '../agent/agent.aggregate';\n";

suite(rule, {
  accepts: [
    {
      title: "the flow refers to its agent by id",
      file: flowTypes,
      source:
        "import type { AggregateID } from '@core/ddd';\nexport type FlowProps = { agentId: AggregateID };",
    },
    {
      title: "the flow holds an array of its own step entities",
      file: flowTypes,
      source:
        "import { StepEntity } from './step/step.entity';\nexport type FlowProps = { steps: StepEntity[] };",
    },
    {
      title: "the flow points back at its own aggregate class",
      file: flowTypes,
      source:
        "import type { FlowAggregate } from './flow.aggregate';\nexport interface FlowProps { parent: FlowAggregate | null }",
    },
    {
      title: "an agent appears only as a method parameter",
      file: flowAggregate,
      source:
        importAgent +
        "export interface FlowProps { assign(agent: AgentAggregate): void }\nexport class FlowAggregate extends Entity<FlowProps> {}",
    },
    {
      title: "an agent appears only in a function-typed property",
      file: flowTypes,
      source:
        importAgent +
        "export type FlowProps = { onHandoff: (agent: AgentAggregate) => void };",
    },
    {
      title: "an agent is only returned by a call signature",
      file: flowTypes,
      source: importAgent + "export type FlowProps = { (): AgentAggregate };",
    },
    {
      title: "an agent is only returned by a construct signature",
      file: flowTypes,
      source:
        importAgent + "export interface FlowProps { new (): AgentAggregate }",
    },
    {
      title: "an agent appears only in the extends clause",
      file: flowTypes,
      source:
        importAgent +
        "export interface FlowProps extends AgentAggregate { retries: number }",
    },
    {
      title: "a type without the Props ending may hold an agent",
      file: flowTypes,
      source: importAgent + "export type FlowView = { agent: AgentAggregate };",
    },
    {
      title: "a types file next to a value object is out of scope",
      file: inTree(`${domain}/trigger/trigger.types.ts`),
      source:
        importAgent + "export type TriggerProps = { owner: AgentAggregate };",
    },
    {
      title: "a namespace-qualified reference is not followed",
      file: flowTypes,
      source:
        "import * as agents from '../agent/agent.aggregate';\nexport type FlowProps = { agent: agents.AgentAggregate };",
    },
  ],
  rejects: [
    {
      title: "the flow props hold an agent directly",
      file: flowTypes,
      source:
        importAgent + "export type FlowProps = { agent: AgentAggregate };",
      problems: [
        { says: /FlowProps.*AgentAggregate.*flow aggregate.*by identity/s },
      ],
    },
    {
      title: "an interface props holds an array of agents",
      file: flowTypes,
      source:
        importAgent +
        "export interface FlowProps { agents: Array<AgentAggregate> }",
      problems: 1,
    },
    {
      title: "the props hold agents as map values",
      file: flowTypes,
      source:
        importAgent +
        "type FlowProps = { byLane: Map<string, AgentAggregate> };",
      problems: 1,
    },
    {
      title: "the aggregate file holds a nullable readonly array of agents",
      file: flowAggregate,
      source:
        importAgent +
        "export type FlowProps = { crew: ReadonlyArray<AgentAggregate> | null };\nexport class FlowAggregate extends Entity<FlowProps> {}",
      problems: 1,
    },
    {
      title: "each foreign aggregate is reported once per props",
      file: flowTypes,
      source:
        importAgent +
        "import { WorktreeAggregate as Tree } from '../worktree/worktree.aggregate';\nexport type FlowProps = { lead: AgentAggregate; helpers: AgentAggregate[]; place: { tree: Tree } };",
      problems: [{ says: /AgentAggregate/ }, { says: /Tree/ }],
    },
  ],
});
