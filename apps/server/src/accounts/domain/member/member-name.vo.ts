import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";

export interface MemberNameProps {
  value: string;
}

function capitalized(word: string): string {
  return `${word.charAt(0).toLocaleUpperCase("en")}${word.slice(1).toLocaleLowerCase("en")}`;
}

export class MemberNameVO extends ValueObject<MemberNameProps> {
  public static fromEmail(email: string): MemberNameVO {
    const local = email.split("@")[0]?.split("+")[0] ?? "";
    const words = local.split(/[._-]+/).filter((word) => word !== "");
    const value = words.map((word) => capitalized(word)).join(" ");
    return new MemberNameVO({ value: value === "" ? email : value });
  }

  public get value(): string {
    return this.props.value;
  }

  protected validate(props: MemberNameProps): void {
    if (props.value.trim() === "") {
      throw new ArgumentInvalidException("A member has a name");
    }
  }
}
