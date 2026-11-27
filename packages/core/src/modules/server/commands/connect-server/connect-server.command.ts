import { Command } from "@nestjs/cqrs";

export interface ConnectServerProps {
  server: string;
  email: string;
  password: string;
}

export class ConnectServerCommand extends Command<void> {
  public constructor(public readonly props: ConnectServerProps) {
    super();
  }
}
