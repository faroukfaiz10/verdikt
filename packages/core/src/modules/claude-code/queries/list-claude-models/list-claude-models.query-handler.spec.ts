import { CqrsModule, QueryBus } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import { CLAUDE_CODE_PORT } from "@repo/core/modules/claude-code/adapters/claude-code/claude-code.port";
import {
  FAKE_CLAUDE_CODE,
  FakeClaudeCodeAdapter,
} from "@repo/core/modules/claude-code/adapters/claude-code/fake-claude-code.adapter";
import { CoreClaudeCodeModule } from "@repo/core/modules/claude-code/claude-code.module";
import { ListClaudeModelsQuery } from "@repo/core/modules/claude-code/queries/list-claude-models/list-claude-models.query";
import { CoreShellEnvironmentModule } from "@repo/core/modules/shell-environment/shell-environment.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const EVERY_EFFORT = ["low", "medium", "high", "xhigh", "max"];

const LISTING = {
  defaultModel: "sonnet",
  own: null,
  models: [
    {
      value: "claude-opus-4-8",
      displayName: "Opus 4.8",
      description: "Legacy",
      effortLevels: ["low", "high"],
      supportsFastMode: true,
      disabled: false,
      resolvedModel: null,
    },
  ],
} as const;

async function bootWith(port: FakeClaudeCodeAdapter): Promise<TestingModule> {
  const { module } = await createCoreTestingModule({
    dialect: new InMemoryDatabaseDialectAdapter(),
    env: { VERDIKT_HOST_ADAPTERS: "fake" },
    imports: [
      CqrsModule.forRoot(),
      CoreShellEnvironmentModule,
      CoreClaudeCodeModule,
    ],
    overrides: [{ provide: CLAUDE_CODE_PORT, useValue: port }],
  });
  await module.init();
  return module;
}

describe("ListClaudeModelsQueryHandler", () => {
  let module: TestingModule;

  beforeEach(async () => {
    ({ module } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      env: { VERDIKT_HOST_ADAPTERS: "fake" },
      imports: [
        CqrsModule.forRoot(),
        CoreShellEnvironmentModule,
        CoreClaudeCodeModule,
      ],
      overrides: [
        { provide: CLAUDE_CODE_PORT, useValue: new FakeClaudeCodeAdapter([]) },
      ],
    }));
    await module.init();
  });

  afterEach(async () => {
    await module.close();
  });

  it("answers the four aliases, their effort levels and fast mode on Opus alone, without looking for claude", async () => {
    await expect(
      module.get(QueryBus).execute(new ListClaudeModelsQuery({ fresh: false })),
    ).resolves.toEqual({
      source: "aliases",
      hooksOff: false,
      models: [
        {
          value: "fable",
          displayName: "Fable",
          description: "For the hardest tasks",
          effortLevels: EVERY_EFFORT,
          supportsFastMode: false,
          isDefault: false,
          disabled: false,
          version: null,
          older: false,
          resolvedModel: null,
        },
        {
          value: "opus",
          displayName: "Opus",
          description: "For complex tasks",
          effortLevels: EVERY_EFFORT,
          supportsFastMode: true,
          isDefault: false,
          disabled: false,
          version: null,
          older: false,
          resolvedModel: null,
        },
        {
          value: "sonnet",
          displayName: "Sonnet",
          description: "Fast and capable",
          effortLevels: EVERY_EFFORT,
          supportsFastMode: false,
          isDefault: false,
          disabled: false,
          version: null,
          older: false,
          resolvedModel: null,
        },
        {
          value: "haiku",
          displayName: "Haiku",
          description: "Fastest, for small tasks",
          effortLevels: [],
          supportsFastMode: false,
          isDefault: false,
          disabled: false,
          version: null,
          older: false,
          resolvedModel: null,
        },
      ],
    });
  });

  it("hands out a list a caller cannot change for the next one", async () => {
    const bus = module.get(QueryBus);
    const first = await bus.execute(
      new ListClaudeModelsQuery({ fresh: false }),
    );
    first.models[0]?.effortLevels.pop();

    const second = await bus.execute(
      new ListClaudeModelsQuery({ fresh: false }),
    );

    expect(second.models[0]?.effortLevels).toEqual(EVERY_EFFORT);
  });
});

describe("ListClaudeModelsQueryHandler, asked for a fresh list", () => {
  it("waits for the probe and answers what Claude Code lists, merged with the aliases", async () => {
    const port = new FakeClaudeCodeAdapter([FAKE_CLAUDE_CODE], LISTING);
    const module = await bootWith(port);
    const bus = module.get(QueryBus);

    const fresh = await bus.execute(new ListClaudeModelsQuery({ fresh: true }));
    const kept = await bus.execute(new ListClaudeModelsQuery({ fresh: false }));

    expect(port.probed).toEqual([FAKE_CLAUDE_CODE.path]);
    expect(fresh.source).toBe("claude-code");
    expect(fresh.models.map((model) => model.value)).toEqual([
      "fable",
      "opus",
      "sonnet",
      "haiku",
      "claude-opus-4-8",
    ]);
    expect(fresh.models.at(-1)).toEqual({
      value: "claude-opus-4-8",
      displayName: "Opus 4.8",
      description: "Legacy",
      effortLevels: ["low", "high"],
      supportsFastMode: true,
      isDefault: false,
      disabled: false,
      version: "4.8",
      older: true,
      resolvedModel: null,
    });
    expect(
      fresh.models.filter((model) => model.isDefault).map((m) => m.value),
    ).toEqual(["sonnet"]);
    expect(kept).toEqual(fresh);
    await module.close();
  });

  it("answers the four aliases when Claude Code is too old to list its models", async () => {
    const module = await bootWith(
      new FakeClaudeCodeAdapter([FAKE_CLAUDE_CODE], "unsupported"),
    );

    const fresh = await module
      .get(QueryBus)
      .execute(new ListClaudeModelsQuery({ fresh: true }));

    expect(fresh.source).toBe("aliases");
    expect(fresh.models).toHaveLength(4);
    await module.close();
  });
});
