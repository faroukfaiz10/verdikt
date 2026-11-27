import { Query } from "@nestjs/cqrs";
import type { GetServerResponseDto } from "@repo/core/modules/server/queries/get-server/get-server.response.dto";

export class GetServerQuery extends Query<GetServerResponseDto> {}
