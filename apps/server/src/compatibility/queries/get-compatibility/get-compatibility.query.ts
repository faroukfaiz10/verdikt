import { Query } from "@nestjs/cqrs";

import type { GetCompatibilityResponseDto } from "~/compatibility/queries/get-compatibility/get-compatibility.response.dto";

export class GetCompatibilityQuery extends Query<GetCompatibilityResponseDto> {}
