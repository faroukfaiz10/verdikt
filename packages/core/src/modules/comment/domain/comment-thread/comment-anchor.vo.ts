import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";

export const COMMENT_ANCHOR_UNITS = [
  "block",
  "list-item",
  "table-cell",
  "code",
  "change",
] as const;

export type CommentAnchorUnit = (typeof COMMENT_ANCHOR_UNITS)[number];

export interface CommentAnchorProps {
  unit: CommentAnchorUnit;
  exact: string;
  prefix: string | null;
  suffix: string | null;
}

export class CommentAnchorVO extends ValueObject<CommentAnchorProps> {
  public get unit(): CommentAnchorUnit {
    return this.props.unit;
  }

  public get exact(): string {
    return this.props.exact;
  }

  public get prefix(): string | null {
    return this.props.prefix;
  }

  public get suffix(): string | null {
    return this.props.suffix;
  }

  protected validate(props: CommentAnchorProps): void {
    if (props.exact === "") {
      throw new ArgumentInvalidException("a comment anchor quotes some text");
    }
  }
}
