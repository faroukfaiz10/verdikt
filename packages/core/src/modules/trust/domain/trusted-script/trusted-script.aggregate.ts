import { Entity } from "@repo/core/libs/ddd/entity.base";

export interface TrustedScriptProps {
  root: string;
  script: string;
  fingerprint: string;
  content: string;
}

export interface ApproveScriptInput extends TrustedScriptProps {
  id: string;
  at: Date;
}

export class TrustedScriptAggregate extends Entity<TrustedScriptProps> {
  public static approve({
    id,
    at,
    ...props
  }: ApproveScriptInput): TrustedScriptAggregate {
    return new TrustedScriptAggregate({
      id,
      props,
      createdAt: at,
      updatedAt: at,
    });
  }

  public get root(): string {
    return this.props.root;
  }

  public get script(): string {
    return this.props.script;
  }

  public get fingerprint(): string {
    return this.props.fingerprint;
  }

  public get content(): string {
    return this.props.content;
  }
}
