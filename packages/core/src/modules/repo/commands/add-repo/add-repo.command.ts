import { Command } from "@nestjs/cqrs";
import type { AddRepoResponseDto } from "@repo/core/modules/repo/commands/add-repo/add-repo.response.dto";

export class AddRepoCommand extends Command<AddRepoResponseDto | null> {}
