import { Query } from "@nestjs/cqrs";
import type { GetPreferencesResponseDto } from "@repo/core/modules/preference/queries/get-preferences/get-preferences.response.dto";

export class GetPreferencesQuery extends Query<GetPreferencesResponseDto> {}
