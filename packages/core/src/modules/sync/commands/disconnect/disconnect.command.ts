import { Command } from "@nestjs/cqrs";

export class DisconnectCommand extends Command<void> {}
