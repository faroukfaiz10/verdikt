import { suite } from "../../kit/cases.js";
import { plantEmptyFiles } from "./disk-tree.js";
import { entityLivesUnderItsAggregate as rule } from "./entity-lives-under-its-aggregate.js";

const domain = "srv/modules/sessions/domain";
const inTree = plantEmptyFiles([
  `${domain}/session/session.aggregate.ts`,
  `${domain}/session/turn/turn.entity.ts`,
  `${domain}/session/turn/turn.entity.stub.ts`,
  `${domain}/transcript/transcript.entity.ts`,
  `${domain}/transcript/transcript.entity.stub.ts`,
  `${domain}/run/run.aggregate.ts`,
  `${domain}/run/step.entity.ts`,
]);

suite(rule, {
  accepts: [
    {
      title: "a turn entity is nested in the folder of its session root",
      file: inTree(`${domain}/session/turn/turn.entity.ts`),
      source: "export class TurnEntity extends Entity<TurnProps> {}",
    },
    {
      title: "an aggregate file is not an entity",
      file: inTree(`${domain}/session/session.aggregate.ts`),
      source: "export class SessionAggregate extends Entity<SessionProps> {}",
    },
    {
      title: "an entity stub without a root above is ignored",
      file: inTree(`${domain}/transcript/transcript.entity.stub.ts`),
      source: "export const transcriptStub = {};",
    },
    {
      title: "an entity outside modules is ignored",
      file: inTree("srv/libs/db/row.entity.ts"),
      source: "export class RowEntity {}",
    },
    {
      title: "an entity under database rather than domain is ignored",
      file: inTree("srv/modules/sessions/database/session-row.entity.ts"),
      source: "export class SessionRowEntity {}",
    },
  ],
  rejects: [
    {
      title: "the folder above the entity holds no aggregate",
      file: inTree(`${domain}/transcript/transcript.entity.ts`),
      source:
        "export class TranscriptEntity extends Entity<TranscriptProps> {}",
      problems: [
        { says: /transcript\.entity\.ts.*"domain".*no \.aggregate\.ts file/ },
      ],
    },
    {
      title: "an entity sits beside its aggregate instead of below it",
      file: inTree(`${domain}/run/step.entity.ts`),
      source: "export class StepEntity extends Entity<StepProps> {}",
      problems: 1,
    },
  ],
});
