import { suite } from "../../kit/cases.js";
import { repositoryPortExtendsBase as rule } from "./repository-port-extends-base.js";

const file =
  "packages/core/src/modules/agents/database/agent/agent.repository.port.ts";

suite(rule, {
  accepts: [
    {
      title: "The agent port builds on the DDD repository contract",
      file,
      source: `import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { AgentAggregate } from "../../domain/agent.aggregate";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
    },
    {
      title: "The agent port mixes a local helper with the DDD contract",
      file,
      source: `import { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
interface Searchable {
  search(term: string): Promise<void>;
}
export interface AgentRepositoryPort extends Searchable, RepositoryPort<AgentAggregate> {}`,
    },
    {
      title: "The agent port renames the DDD contract at import",
      file,
      source: `import { RepositoryPort as BaseRepository } from "@repo/core/libs/ddd/repository.port";
export interface AgentRepositoryPort extends BaseRepository<AgentAggregate> {}`,
    },
    {
      title: "The agent port reaches the DDD contract through a namespace",
      file,
      source: `import type * as ddd from "@repo/core/libs/ddd/repository.port";
export interface AgentRepositoryPort extends ddd.RepositoryPort<AgentAggregate> {}`,
    },
    {
      title: "The agent port climbs to the DDD contract with a relative path",
      file,
      source: `import { RepositoryPort } from "../../../../libs/ddd/repository.port";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
    },
    {
      title: "A sound agent port linted from a Windows drive",
      file: "D:\\verdikt\\packages\\core\\src\\modules\\agents\\database\\agent\\agent.repository.port.ts",
      source: `import { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
    },
    {
      title: "The agent folder also declares a cache eviction port",
      file,
      source: `export interface AgentCacheInvalidationPort {
  evict(id: string): Promise<void>;
}`,
    },
    {
      title: "The agent port file declares an agent lookup alias",
      file,
      source: "export type AgentLookup = { id: string };",
    },
    {
      title: "The DDD library's own repository contract file",
      file: "packages/core/src/libs/ddd/repository.port.ts",
      source: `export interface RepositoryPort<T> {
  save(entity: T): Promise<void>;
}`,
    },
    {
      title: "The agent repository file declares a port-shaped interface",
      file: "packages/core/src/modules/agents/database/agent/agent.repository.ts",
      source: "export interface AgentRepositoryPort {}",
    },
  ],
  rejects: [
    {
      title: "The agent port stands alone",
      file,
      source: `export interface AgentRepositoryPort {
  save(): Promise<void>;
}`,
      problems: [
        {
          says: /AgentRepositoryPort[\s\S]*@repo\/core\/libs\/ddd\/repository\.port/,
        },
      ],
    },
    {
      title: "The agent port builds on a singleton contract instead",
      file,
      source: `import { SingletonRepositoryPort } from "@repo/core/libs/ddd/singleton-repository.port";
export interface AgentRepositoryPort extends SingletonRepositoryPort<AgentAggregate> {}`,
      problems: 1,
    },
    {
      title: "The agent port builds on a RepositoryPort redeclared in the file",
      file,
      source: `interface RepositoryPort<T> {
  save(item: T): Promise<void>;
}
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
      problems: [{ says: /^RepositoryPort/ }, { says: /^AgentRepositoryPort/ }],
    },
    {
      title:
        "The agent port builds on another export renamed as RepositoryPort",
      file,
      source: `import { PageOfAgents as RepositoryPort } from "@repo/core/libs/ddd/repository.port";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
      problems: 1,
    },
    {
      title: "The agent port builds on a RepositoryPort from a shared module",
      file,
      source: `import { RepositoryPort } from "@repo/core/modules/shared/repository.port";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}`,
      problems: 1,
    },
    {
      title: "A private agent port is shared through a type export",
      file,
      source: `interface AgentRepositoryPort {
  remove(id: string): Promise<void>;
}
export type { AgentRepositoryPort };`,
      problems: 1,
    },
    {
      title: "The agent port is a type alias of the contract",
      file,
      source: `import { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
export type AgentRepositoryPort = RepositoryPort<AgentAggregate>;`,
      problems: [{ says: /AgentRepositoryPort[\s\S]*type alias/ }],
    },
    {
      title: "The skill port beside a sound agent port stands alone",
      file,
      source: `import { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
export interface AgentRepositoryPort extends RepositoryPort<AgentAggregate> {}
export interface SkillRepositoryPort {}`,
      problems: [{ says: /SkillRepositoryPort/ }],
    },
  ],
});
