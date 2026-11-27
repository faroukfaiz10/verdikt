import { writeFileSync } from "node:fs";

import { suite } from "../../kit/cases.js";
import { buildingBlockIsAGlossaryTerm as rule } from "./building-block-is-a-glossary-term.js";
import { plantEmptyFiles } from "./disk-tree.js";

const sessions = "srv/modules/sessions";
const flows = "srv/modules/flows";
const inTree = plantEmptyFiles([
  `${sessions}/GLOSSARY.md`,
  `${sessions}/domain/session/session.aggregate.ts`,
  `${flows}/domain/flow/flow.aggregate.ts`,
]);
writeFileSync(
  inTree(`${sessions}/GLOSSARY.md`),
  [
    "# Sessions",
    "",
    "One agent working on one task.",
    "",
    "## Language",
    "",
    "**Session**:",
    "One run of an agent on a task, from its first prompt to its verdict.",
    "_Avoid_: conversation, chat",
    "",
    "**Agent turn**:",
    "One reply of the agent inside a session.",
    "_Avoid_: message, step",
    "",
  ].join("\n"),
);

suite(rule, {
  accepts: [
    {
      title: "an aggregate named after a glossary term",
      file: inTree(`${sessions}/domain/session/session.aggregate.ts`),
      source: "export class SessionAggregate {}",
    },
    {
      title: "an entity named after a two-word glossary term",
      file: inTree(
        `${sessions}/domain/session/agent-turn/agent-turn.entity.ts`,
      ),
      source: "export class AgentTurnEntity {}",
    },
    {
      title: "a value object is free to use any name",
      file: inTree(`${sessions}/domain/session/prompt.vo.ts`),
      source: "export class PromptVO {}",
    },
    {
      title: "a module without a glossary is left to the layout rule",
      file: inTree(`${flows}/domain/flow/flow.aggregate.ts`),
      source: "export class FlowAggregate {}",
    },
    {
      title: "a file outside the domain folder",
      file: inTree(`${sessions}/database/chat/chat.repository.ts`),
      source: "export class ChatRepository {}",
    },
  ],
  rejects: [
    {
      title: "an aggregate named with a word the glossary rules out",
      file: inTree(`${sessions}/domain/conversation/conversation.aggregate.ts`),
      source: "export class ConversationAggregate {}",
      problems: [{ says: /rules out in favour of "Session"/ }],
    },
    {
      title: "an entity whose concept the glossary does not define",
      file: inTree(`${sessions}/domain/session/artefact/artefact.entity.ts`),
      source: "export class ArtefactEntity {}",
      problems: [{ says: /does not define/ }],
    },
  ],
});
