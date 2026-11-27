import {
  ALIAS,
  CONFIG_SERVICE,
  ENTITY_BASE,
  lines,
  NEST_MODULE,
  STEP_ENTITY,
} from "./rule-fixtures-back-kit.mts";
import { type Sample } from "./rule-fixtures-kit.mts";

export function nest(home: string): Sample[] {
  const inner = `${home}/lint-fixture`;
  return [
    {
      guards:
        "a constructor injects a type-only import, which Nest cannot resolve at runtime",
      path: `${inner}/lint-fixture-di.service.ts`,
      source: lines(
        `import { Injectable } from "@nestjs/common";`,
        `import type { CoreConfigService } from "@repo/core/modules/config/config.service";`,
        "",
        "@Injectable()",
        "export class LintFixtureDiService {",
        "  private readonly config: CoreConfigService;",
        "",
        "  public constructor(config: CoreConfigService) {",
        "    this.config = config;",
        "  }",
        "",
        "  public agentMode(): string {",
        "    return this.config.getAdapterMode();",
        "  }",
        "}",
      ),
      fires: ["verdikt-nest/no-type-only-di-param"],
      silent: [],
    },
    {
      guards: "a module exports a service that is not its own",
      path: `${inner}/lint-fixture.module.ts`,
      source: lines(
        NEST_MODULE,
        CONFIG_SERVICE,
        "",
        "@Module({ providers: [CoreConfigService], exports: [CoreConfigService] })",
        "export class CoreLintFixtureModule {}",
      ),
      fires: ["verdikt-nest/module-exports-service-only"],
      silent: [],
    },
    {
      guards:
        "a provider factory pulls a dependency through ModuleRef instead of inject",
      path: `${home}/lint-fixture-factory/lint-fixture-factory.module.ts`,
      source: lines(
        NEST_MODULE,
        `import { ModuleRef } from "@nestjs/core";`,
        CONFIG_SERVICE,
        "",
        `export const LINT_FIXTURE_AGENT_MODE = Symbol("LINT_FIXTURE_AGENT_MODE");`,
        "",
        "@Module({",
        "  providers: [",
        "    {",
        "      provide: LINT_FIXTURE_AGENT_MODE,",
        "      useFactory: (moduleRef: ModuleRef): string => moduleRef.get(CoreConfigService).getAdapterMode(),",
        "      inject: [ModuleRef],",
        "    },",
        "  ],",
        "})",
        "export class CoreLintFixtureFactoryModule {}",
      ),
      fires: ["verdikt-nest/no-module-ref-in-factory"],
      silent: [],
    },
    {
      guards: "a function takes more positional parameters than allowed",
      path: `${inner}/lint-fixture-params.ts`,
      source: lines(
        "export function lintFixtureStartSession(agent: string, branch: string, prompt: string): string {",
        `  return [agent, branch, prompt].join(":");`,
        "}",
      ),
      fires: ["verdikt-nest/no-more-than-two-positional-params"],
      silent: [],
    },
    {
      guards: "a command handler depends on the HTTP body shape",
      path: `${inner}/lint-fixture-start.command-handler.ts`,
      source: lines(
        `import type { LintFixtureStartRequestDto } from "${ALIAS}/lint-fixture/lint-fixture-start.request.dto";`,
        "",
        "export type LintFixtureStartInput = LintFixtureStartRequestDto;",
      ),
      fires: ["verdikt-nest/request-dto-stays-at-the-http-edge"],
      silent: [],
    },
    {
      guards: "a spec may build a request DTO",
      path: `${inner}/lint-fixture-start.request.dto.spec.ts`,
      source: lines(
        `import type { LintFixtureStartRequestDto } from "${ALIAS}/lint-fixture/lint-fixture-start.request.dto";`,
        "",
        "export type LintFixtureStartInput = LintFixtureStartRequestDto;",
      ),
      silent: ["verdikt-nest/request-dto-stays-at-the-http-edge"],
      fires: [],
    },
  ];
}

export function domainModel(home: string): Sample[] {
  const domain = `${home}/domain`;
  const block = `${domain}/lint-fixture-block`;
  return [
    {
      guards:
        "an aggregate class is named for another building block than its file",
      path: `${block}/lint-fixture-block.aggregate.ts`,
      source: lines(
        ENTITY_BASE,
        `import type { LintFixtureBlockProps } from "${ALIAS}/domain/lint-fixture-block/lint-fixture-block.types";`,
        "",
        "export class LintFixtureTaskAggregate extends Entity<LintFixtureBlockProps> {}",
      ),
      fires: ["verdikt-ddd/building-block-naming"],
      silent: [],
    },
    {
      guards: "props hold another aggregate instead of its id",
      path: `${block}/lint-fixture-block.types.ts`,
      source: lines(
        `import type { SessionAggregate } from "@repo/core/modules/session/domain/session/session.aggregate";`,
        "",
        "export interface LintFixtureBlockProps {",
        "  session: SessionAggregate;",
        "}",
      ),
      fires: ["verdikt-ddd/no-aggregate-in-props"],
      silent: [],
    },
    {
      guards: "a repository persists a child entity, as if it were a root",
      path: `${home}/database/lint-fixture-persists/lint-fixture-persists.repository.port.ts`,
      source: lines(
        STEP_ENTITY,
        "",
        `export const LINT_FIXTURE_PERSISTS_REPOSITORY = Symbol("LINT_FIXTURE_PERSISTS_REPOSITORY");`,
        "",
        "export interface LintFixturePersistsRepositoryPort {",
        "  findSteps(flowId: string): Promise<StepEntity[]>;",
        "}",
      ),
      fires: ["verdikt-ddd/repository-persists-an-aggregate"],
      silent: [],
    },
    {
      guards: "an entity lives outside the folder of its aggregate",
      path: `${domain}/lint-fixture-child/lint-fixture-child.entity.ts`,
      source: lines(
        ENTITY_BASE,
        "",
        "export interface LintFixtureChildProps {",
        "  body: string;",
        "}",
        "",
        "export class LintFixtureChildEntity extends Entity<LintFixtureChildProps> {}",
      ),
      fires: ["verdikt-ddd/entity-lives-under-its-aggregate"],
      silent: [],
    },
    {
      guards: "a value object carries an entity, which has an identity",
      path: `${domain}/lint-fixture-value/lint-fixture-value.vo.ts`,
      source: lines(
        `import { ValueObject } from "@repo/core/libs/ddd/value-object.base";`,
        STEP_ENTITY,
        "",
        "export interface LintFixtureValueProps {",
        "  step: StepEntity;",
        "}",
        "",
        "export class LintFixtureValue extends ValueObject<LintFixtureValueProps> {",
        "  protected validate(): void {}",
        "}",
      ),
      fires: ["verdikt-ddd/no-entity-in-value-object"],
      silent: [],
    },
    {
      guards: "a domain block reads the clock instead of taking the instant",
      path: `${block}/lint-fixture-block.events.ts`,
      source: lines("export const lintFixtureBlockSeenAt = Date.now();"),
      fires: ["verdikt-ddd/domain-never-reads-the-clock"],
      silent: [],
    },
  ];
}

export function cqrs(home: string): Sample[] {
  const queries = `${home}/queries/lint-fixture-probe`;
  const commands = `${home}/commands/lint-fixture-poke`;
  return [
    {
      guards: "a query that implements IQuery leaves the bus result untyped",
      path: `${queries}/lint-fixture-probe.query.ts`,
      source: lines(
        `import type { IQuery } from "@nestjs/cqrs";`,
        "",
        "export class LintFixtureProbeQuery implements IQuery {}",
      ),
      fires: ["verdikt-cqrs/message-extends-typed-base"],
      silent: [],
    },
    {
      guards:
        "a command handler implements another message and is no provider of its module",
      path: `${commands}/lint-fixture-poke.command-handler.ts`,
      source: lines(
        `import { CommandHandler, type ICommandHandler, type IQuery } from "@nestjs/cqrs";`,
        "",
        "class LintFixturePokeCommand {}",
        "",
        "@CommandHandler(LintFixturePokeCommand)",
        "export class LintFixturePokeCommandHandler implements ICommandHandler<IQuery> {",
        "  public execute(): Promise<null> {",
        "    return Promise.resolve(null);",
        "  }",
        "}",
      ),
      fires: [
        "verdikt-cqrs/handler-matches-its-message",
        "verdikt-cqrs/handler-is-a-provider",
      ],
      silent: [],
    },
    {
      guards: "a command declares an optional prop",
      path: `${commands}/lint-fixture-poke.command.ts`,
      source: lines(
        `import { Command } from "@nestjs/cqrs";`,
        "",
        "export interface LintFixturePokeProps {",
        "  target?: string;",
        "}",
        "",
        "export class LintFixturePokeCommand extends Command<void> {",
        "  public constructor(public readonly props: LintFixturePokeProps) {",
        "    super();",
        "  }",
        "}",
      ),
      fires: ["verdikt-cqrs/message-props-are-required"],
      silent: [],
    },
    {
      guards: "a bus result is annotated by hand",
      path: `${home}/lint-fixture-bus.service.ts`,
      source: lines(
        `import type { QueryBus } from "@nestjs/cqrs";`,
        "",
        "export async function lintFixtureAsk(queryBus: QueryBus, query: object): Promise<string> {",
        "  const answer: string = await queryBus.execute(query);",
        "  return answer;",
        "}",
      ),
      fires: ["verdikt-cqrs/bus-result-is-inferred"],
      silent: [],
    },
  ];
}
