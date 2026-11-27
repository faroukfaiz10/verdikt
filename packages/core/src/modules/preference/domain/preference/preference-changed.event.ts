import type { PreferenceName } from "@repo/core/modules/preference/domain/preference/preference.catalog";

export class PreferenceChangedEvent {
  public constructor(public readonly name: PreferenceName) {}
}
