import { isBlank } from "@repo/core/libs/ddd/is-blank";
import { ArgumentNotProvidedException } from "@repo/core/libs/exceptions/exception";

export abstract class ValueObject<T> {
  protected readonly props: T;

  public constructor(props: T) {
    if (isBlank(props)) {
      throw new ArgumentNotProvidedException(
        "A value object needs non-empty props",
      );
    }
    this.validate(props);
    this.props = props;
  }

  protected abstract validate(props: T): void;
}
