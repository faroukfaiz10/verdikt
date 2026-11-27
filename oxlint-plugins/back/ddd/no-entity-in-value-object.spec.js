import { suite } from "../../kit/cases.js";
import { plantEmptyFiles } from "./disk-tree.js";
import { noEntityInValueObject as rule } from "./no-entity-in-value-object.js";

const domain = "api/modules/comments/domain";
const inTree = plantEmptyFiles([
  `${domain}/anchor/anchor.vo.ts`,
  `${domain}/anchor/anchor.types.ts`,
  `${domain}/thread/thread.aggregate.ts`,
  `${domain}/thread/thread.types.ts`,
]);
const anchorVo = inTree(`${domain}/anchor/anchor.vo.ts`);
const anchorTypes = inTree(`${domain}/anchor/anchor.types.ts`);
const importAuthor =
  "import { AuthorEntity } from '../author/author.entity';\n";

suite(rule, {
  accepts: [
    {
      title: "the author only reaches the value object through a method",
      file: anchorVo,
      source:
        importAuthor +
        "export type AnchorProps = { line: string };\nexport class AnchorVO extends ValueObject<AnchorProps> { by(author: AuthorEntity) { return author; } }",
    },
    {
      title: "a call signature returns the author",
      file: anchorTypes,
      source: importAuthor + "export type AnchorProps = { (): AuthorEntity };",
    },
    {
      title: "a construct signature returns the author",
      file: anchorTypes,
      source:
        importAuthor + "export interface AnchorProps { new (): AuthorEntity }",
    },
    {
      title: "a helper type without the Props ending holds the author",
      file: anchorTypes,
      source:
        importAuthor +
        "export type AnchorContext = { author: AuthorEntity };\nexport type AnchorProps = { line: number };",
    },
    {
      title: "a value object wrapping a primitive checks no props",
      file: anchorVo,
      source:
        importAuthor +
        "export type AnchorProps = { author: AuthorEntity };\nexport class AnchorVO extends ValueObject<string> {}",
    },
    {
      title: "a types file next to an aggregate is out of scope",
      file: inTree(`${domain}/thread/thread.types.ts`),
      source:
        importAuthor + "export type ThreadProps = { author: AuthorEntity };",
    },
    {
      title: "only the props the value object uses are checked",
      file: anchorVo,
      source:
        importAuthor +
        "type AnchorProps = { line: number };\ntype DraftProps = { author: AuthorEntity };\nexport class AnchorVO extends ValueObject<AnchorProps> {}",
    },
  ],
  rejects: [
    {
      title: "the props of the value object hold the author",
      file: anchorVo,
      source:
        importAuthor +
        "interface AnchorProps { line: number; author: AuthorEntity }\nexport class AnchorVO extends ValueObject<AnchorProps> {}",
      problems: [{ says: /AnchorProps.*AuthorEntity/ }],
    },
    {
      title: "a types file holds an array of authors",
      file: anchorTypes,
      source:
        importAuthor + "export type AnchorProps = { authors: AuthorEntity[] };",
      problems: 1,
    },
    {
      title: "an interface props holds a nullable thread aggregate",
      file: anchorTypes,
      source:
        "import type { ThreadAggregate } from '../thread/thread.aggregate';\nexport interface AnchorProps { thread: ThreadAggregate | null }",
      problems: [{ says: /AnchorProps.*ThreadAggregate/ }],
    },
  ],
});
