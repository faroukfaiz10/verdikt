import { Query } from "@nestjs/cqrs";
import type { GetBoardResponseDto } from "@repo/core/modules/team/queries/get-board/get-board.response.dto";

export class GetBoardQuery extends Query<GetBoardResponseDto> {}
