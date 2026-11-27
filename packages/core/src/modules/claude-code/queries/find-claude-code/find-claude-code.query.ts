import { Query } from "@nestjs/cqrs";
import type { FindClaudeCodeResponseDto } from "@repo/core/modules/claude-code/queries/find-claude-code/find-claude-code.response.dto";

export class FindClaudeCodeQuery extends Query<FindClaudeCodeResponseDto> {}
