import { createHash, randomBytes } from "node:crypto";

import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { LINK_TOKEN_PATTERN } from "@repo/server-contract/links.contract";

const TOKEN_BYTES = 32;

export interface LinkTokenProps {
  value: string;
}

export class LinkTokenVO extends ValueObject<LinkTokenProps> {
  public static mint(): LinkTokenVO {
    return new LinkTokenVO({
      value: randomBytes(TOKEN_BYTES).toString("base64url"),
    });
  }

  public get value(): string {
    return this.props.value;
  }

  public hash(): string {
    return createHash("sha256").update(this.props.value).digest("hex");
  }

  protected validate(props: LinkTokenProps): void {
    if (!LINK_TOKEN_PATTERN.test(props.value)) {
      throw new ArgumentInvalidException(
        "A link token is 32 random bytes written in base64url",
      );
    }
  }
}
