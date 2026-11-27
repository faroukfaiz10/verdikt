import type {
  ClaudeModelListStorePort,
  KeptModelList,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/claude-model-list-store.port";

export class InMemoryClaudeModelListStoreAdapter implements ClaudeModelListStorePort {
  public reads = 0;
  private kept: KeptModelList | null;

  public constructor(kept: KeptModelList | null = null) {
    this.kept = kept;
  }

  public read(): Promise<KeptModelList | null> {
    this.reads += 1;
    return Promise.resolve(this.kept);
  }

  public write(list: KeptModelList): Promise<void> {
    this.kept = list;
    return Promise.resolve();
  }

  public clear(): Promise<void> {
    this.kept = null;
    return Promise.resolve();
  }
}
