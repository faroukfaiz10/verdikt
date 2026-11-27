import { Query } from "@nestjs/cqrs";
import type { GetAgentInstructionResponseDto } from "@repo/core/modules/session/queries/get-agent-instruction/get-agent-instruction.response.dto";

export class GetAgentInstructionQuery extends Query<GetAgentInstructionResponseDto> {}
