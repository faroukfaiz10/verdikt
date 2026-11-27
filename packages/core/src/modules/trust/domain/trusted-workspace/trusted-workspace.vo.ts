import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";

export interface TrustedWorkspaceProps {
  root: string;
  script: string;
  fingerprint: string;
  content: string;
}

export class TrustedWorkspaceVO extends ValueObject<TrustedWorkspaceProps> {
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

  protected validate(props: TrustedWorkspaceProps): void {
    if (props.root === "" || props.script === "" || props.fingerprint === "") {
      throw new ArgumentInvalidException(
        "a trusted workspace needs a root, a script and a fingerprint",
      );
    }
  }
}
