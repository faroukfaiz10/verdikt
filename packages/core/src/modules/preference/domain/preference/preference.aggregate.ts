import { Entity } from "@repo/core/libs/ddd/entity.base";
import {
  PREFERENCE_CATALOG,
  type PreferenceName,
  type PreferenceValues,
} from "@repo/core/modules/preference/domain/preference/preference.catalog";

export interface PreferenceProps<Name extends PreferenceName = PreferenceName> {
  name: Name;
  value: PreferenceValues[Name];
}

export class PreferenceAggregate<
  Name extends PreferenceName = PreferenceName,
> extends Entity<PreferenceProps<Name>> {
  public static choose<Name extends PreferenceName>(choice: {
    name: Name;
    value: PreferenceValues[Name];
    at: Date;
  }): PreferenceAggregate<Name> {
    return new PreferenceAggregate({
      id: choice.name,
      props: { name: choice.name, value: choice.value },
      createdAt: choice.at,
      updatedAt: choice.at,
    });
  }

  public get name(): Name {
    return this.props.name;
  }

  public isNamed<Other extends PreferenceName>(
    name: Other,
  ): this is PreferenceAggregate<Other> {
    return this.id === name;
  }

  public value(): PreferenceValues[Name] {
    return this.props.value;
  }

  public isDefault(): boolean {
    return PREFERENCE_CATALOG[this.props.name].isDefault(this.props.value);
  }

  public encoded(): string {
    return PREFERENCE_CATALOG[this.props.name].encode(this.props.value);
  }
}
