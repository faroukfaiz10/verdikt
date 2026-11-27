import type {
  ProcessRegistryPort,
  ProcessRegistryRead,
  ProcessRegistryState,
} from "@repo/core/modules/process/adapters/process-registry/process-registry.port";

export class InMemoryProcessRegistryAdapter implements ProcessRegistryPort {
  public problem: string | null = null;

  public constructor(public state: ProcessRegistryState | null = null) {}

  public read(): ProcessRegistryRead {
    return { state: this.state, problem: this.problem };
  }

  public write(state: ProcessRegistryState): void {
    this.state = state;
  }
}
