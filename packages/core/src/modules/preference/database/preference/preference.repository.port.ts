import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { PreferenceAggregate } from "@repo/core/modules/preference/domain/preference/preference.aggregate";

export const PREFERENCE_REPOSITORY = Symbol("PREFERENCE_REPOSITORY");

export interface PreferenceRepositoryPort extends RepositoryPort<PreferenceAggregate> {}
