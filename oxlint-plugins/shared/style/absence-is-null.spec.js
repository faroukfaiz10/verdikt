import { fileURLToPath } from "node:url";

import { suite } from "../../kit/cases.js";
import { absenceIsNull } from "./absence-is-null.js";

const lines = (...parts) => parts.join("\n");
const inData = {
  says: /`undefined` in a data type.*Write `T \| null` instead.*`\?\? null`.*`…Options`/s,
};
const inReturn = {
  says: /A return type with `undefined`.*Return `T \| null`.*`\?\? null`/s,
};
const optionalProperty = (name) => ({
  says: new RegExp(
    `\`${name}\\?\` makes a data field optional.*Make it required and type it \`T \\| null\``,
    "s",
  ),
});
const optionalMethod = (name) => ({
  says: new RegExp(
    `\`${name}\\?\\(\\)\` makes a method of a data type optional.*Make it required`,
    "s",
  ),
});

const manifestTree = fileURLToPath(
  new URL("fixtures/absence-is-null/", import.meta.url),
);

suite(absenceIsNull, {
  cwd: manifestTree,
  accepts: [
    {
      title: "a nullable field and a nullable return",
      file: "packages/core/src/modules/sessions/domain/session.entity.ts",
      source: lines(
        "export interface SessionProps { endedAt: Date | null }",
        "export function endedAt(props: SessionProps): Date | null { return props.endedAt; }",
      ),
    },
    {
      title: "optional parameters, defaults and undefined in a parameter",
      file: "packages/core/src/modules/logging/logging.service.ts",
      source: lines(
        "export class LoggingService {",
        "  public info(message: string, fields?: LogFields): void {}",
        "  public warn(message: string, fields: LogFields = {}): void {}",
        "  public constructor(private readonly label?: string) {}",
        "}",
        "export interface LoggerPort { error(message: string, fields?: LogFields): void }",
        "export const pick = (level: LogLevel | undefined): void => {};",
      ),
    },
    {
      title: "fields of a type named as an input",
      file: "packages/core/src/modules/database/database.module.ts",
      source: lines(
        "export interface CoreDatabaseModuleOptions { migrations?: Migrations; now?: () => Date }",
        "export type RendererSourceInput = { webDistRoot?: string };",
        "interface ServerConfig { port?: number }",
        "interface HostSettings { theme?: string | undefined }",
        "type ListParams = { limit?: number; cursor?: { after?: string } };",
      ),
    },
    {
      title: "an inline type literal as a parameter type",
      file: "packages/core/src/test-utils/core-testing.ts",
      source:
        "export async function create(options: { migrations?: Migrations; env?: Record<string, string> }): Promise<void> {}",
    },
    {
      title: "undefined in a Record, an index signature and a library generic",
      file: "packages/db/src/synced-table/synced-table.ts",
      source: lines(
        'import { type ColumnType, type Generated } from "kysely";',
        "export type Env = { env: Record<string, string | undefined> };",
        "export interface Lookup { [key: string]: string | undefined }",
        "export interface Row {",
        "  visibility: ColumnType<Visibility, Visibility | undefined, Visibility>;",
        "  id: Generated<string | undefined>;",
        "}",
      ),
    },
    {
      title: "a local variable annotation",
      file: "packages/core/src/modules/health/queries/get-health/get-health.query-handler.ts",
      source: lines(
        "export function race(): void {",
        "  let timer: NodeJS.Timeout | undefined;",
        "}",
      ),
    },
    {
      title: "a function passed to a library API keeps its signature",
      file: "packages/core/src/modules/sessions/sessions.module.ts",
      source: lines(
        'import { Module } from "@nestjs/common";',
        "Module((key: string): string | undefined => undefined);",
      ),
    },
    {
      title: "an object typed against a library type keeps its signature",
      file: "packages/core/src/modules/sessions/sessions.module.ts",
      source: lines(
        'import type { ModuleMetadata } from "@nestjs/common";',
        "export const metadata: ModuleMetadata = { find(): string | undefined { return undefined; } };",
        "export const other = { find(): string | undefined { return undefined; } } satisfies ModuleMetadata;",
      ),
    },
    {
      title: "a platform type counts as a library",
      file: "apps/desktop/src/main/host-supervisor.ts",
      source: lines(
        'import { EventEmitter } from "node:events";',
        "export class Supervisor extends EventEmitter {",
        "  private child?: ChildProcess;",
        "  public current(): ChildProcess | undefined { return this.child; }",
        "}",
      ),
    },
    {
      title: "a class implementing a library interface keeps its signature",
      file: "packages/core/src/modules/logging/nest-logger.ts",
      source: lines(
        'import { LoggerService } from "@nestjs/common";',
        "export class NestLogger implements LoggerService {",
        "  private readonly prefix?: string;",
        "  public read(): string | undefined { return this.prefix; }",
        "}",
      ),
    },
    {
      title: "a class extending a library class through a namespace",
      file: "apps/server/src/http-filter.ts",
      source: lines(
        'import * as nest from "@nestjs/common";',
        "export class HttpFilter extends nest.BaseExceptionFilter {",
        "  public route?: string;",
        "}",
      ),
    },
    {
      title: "an override keeps the signature of its parent",
      file: "packages/core/src/libs/exceptions/exception.base.ts",
      source: lines(
        "export abstract class ExceptionBase extends Error {",
        "  public override readonly cause?: Error;",
        "}",
      ),
    },
    {
      title: "a spec may build partial fixtures",
      file: "packages/host/src/rpc/system.router.spec.ts",
      source: lines(
        "type Overrides = { name?: string };",
        "const build = (overrides: Overrides): string | undefined => overrides.name;",
      ),
    },
    {
      title: "a declaration file describes the platform as it is",
      file: "apps/desktop/src/env.d.ts",
      source: "interface ImportMetaEnv { readonly VITE_URL?: string }",
    },
    {
      title: "undefined outside a union",
      file: "packages/db/src/migrator/database-migrator.ts",
      source: "export const nothing: undefined = undefined;",
    },
  ],
  rejects: [
    {
      title: "optional fields on an interface, a type literal and a class",
      file: "packages/sdk/src/system.contract.ts",
      source: lines(
        "export interface SystemInfo { version?: string }",
        "export type HostInfo = { pid?: number };",
        "export class Session { private endedAt?: Date; }",
      ),
      problems: [
        { ...optionalProperty("version"), line: 1 },
        { ...optionalProperty("pid"), line: 2 },
        { ...optionalProperty("endedAt"), line: 3 },
      ],
    },
    {
      title: "undefined in a data field and a type alias",
      file: "packages/sdk/src/electron-client.ts",
      source: lines(
        "type ConnectionState = { current: Connection | undefined };",
        "export type EndedAt = Date | undefined;",
      ),
      problems: [
        { ...inData, line: 1, column: 48 },
        { ...inData, line: 2, column: 30 },
      ],
    },
    {
      title:
        "undefined in the return of functions, arrows, methods and signatures",
      file: "apps/desktop/src/main/app-file.ts",
      source: lines(
        "export function decode(path: string): string | undefined { return path; }",
        "export const read = (): Promise<string | undefined> => Promise.resolve(undefined);",
        "export interface Bridge { port(): MessagePort | undefined }",
        "export type Resolve = () => string | undefined;",
        "export class Reader { public read(): string | undefined { return undefined; } }",
      ),
      problems: [
        { ...inReturn, line: 1 },
        { ...inReturn, line: 2 },
        { ...inReturn, line: 3 },
        { ...inReturn, line: 4 },
        { ...inReturn, line: 5 },
      ],
    },
    {
      title: "an optional field in a returned shape",
      file: "packages/host/src/rpc/system.router.ts",
      source: "export function info(): { version?: string } { return {}; }",
      problems: [optionalProperty("version")],
    },
    {
      title: "an optional method on a data type",
      file: "packages/core/src/modules/sessions/domain/session.types.ts",
      source: lines(
        "export interface Session { close?(): void }",
        "export class Draft { publish?(): void {} }",
      ),
      problems: [optionalMethod("close"), optionalMethod("publish")],
    },
    {
      title: "a props type is data, not an input",
      file: "packages/core/src/libs/ddd/entity.base.ts",
      source: "export interface CreateEntityProps { createdAt?: Date }",
      problems: [optionalProperty("createdAt")],
    },
    {
      title: "a class implementing one of our own ports gets no pass",
      file: "packages/core/src/modules/system/adapters/os/os.adapter.ts",
      source: lines(
        'import { SystemPort } from "@repo/core/modules/system/adapters/system.port";',
        "export class OsAdapter implements SystemPort {",
        "  private cached?: string;",
        "}",
      ),
      problems: [optionalProperty("cached")],
    },
    {
      title: "a bare specifier that is not a dependency gets no pass",
      file: "packages/sdk/src/electron-client.ts",
      source: lines(
        'import { Thing } from "not-a-dependency";',
        "export class Client extends Thing { private port?: MessagePort; }",
      ),
      problems: [optionalProperty("port")],
    },
  ],
});
