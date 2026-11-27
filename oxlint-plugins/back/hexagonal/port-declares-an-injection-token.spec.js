import { suite } from "../../kit/cases.js";
import { portDeclaresAnInjectionToken as rule } from "./port-declares-an-injection-token.js";

const transcriptPort =
  "packages/core/src/modules/sessions/adapters/transcript-store/transcript-store.port.ts";

suite(rule, {
  accepts: [
    {
      title: "a capability port exports its Symbol token and its interface",
      file: transcriptPort,
      source: `export const TRANSCRIPT_STORE_PORT = Symbol("TRANSCRIPT_STORE_PORT");
export interface TranscriptStorePort { append(line: string): Promise<void>; }`,
    },
    {
      title:
        "a repository port under database/ exports a token without description",
      file: "packages/core/src/modules/sessions/database/session.repository.port.ts",
      source: `export interface SessionRepositoryPort { open(): Promise<string[]>; }
export const SESSION_REPOSITORY_PORT = Symbol();`,
    },
    {
      title: "a port of an app outside modules is out of scope",
      file: "apps/desktop/src/updates/update-feed.port.ts",
      source: `export interface UpdateFeedPort { latest(): string; }`,
    },
    {
      title: "a service inside a module is not a port",
      file: "packages/core/src/modules/sessions/sessions.service.ts",
      source: `export class SessionsService {}`,
    },
    {
      title: "the token may be any declarator of a multi-variable export",
      file: transcriptPort,
      source: `export let retries = 3, TRANSCRIPT_STORE_PORT = Symbol("store");`,
    },
  ],
  rejects: [
    {
      title: "a port exports only its interface",
      file: transcriptPort,
      source: `export interface TranscriptStorePort { append(line: string): Promise<void>; }`,
      problems: [
        {
          says: /transcript-store\.port\.ts.*Symbol\(\) token/s,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title:
        "a token declared locally and exported through a list does not count",
      file: transcriptPort,
      source: `const TRANSCRIPT_STORE_PORT = Symbol("TRANSCRIPT_STORE_PORT");
export interface TranscriptStorePort { append(line: string): Promise<void>; }
export { TRANSCRIPT_STORE_PORT };`,
      problems: [{ says: /Symbol\("<CAPABILITY>_PORT"\)/ }],
    },
    {
      title: "a string constant is not a token",
      file: transcriptPort,
      source: `export const TRANSCRIPT_STORE_PORT = "TRANSCRIPT_STORE_PORT";
export interface TranscriptStorePort { append(line: string): Promise<void>; }`,
      problems: 1,
    },
    {
      title: "a registry symbol from Symbol.for is not accepted",
      file: transcriptPort,
      source: `export const TRANSCRIPT_STORE_PORT = Symbol.for("TRANSCRIPT_STORE_PORT");`,
      problems: 1,
    },
    {
      title: "a symbol created inside a function is not exported",
      file: transcriptPort,
      source: `export function createToken() {
  const TRANSCRIPT_STORE_PORT = Symbol("TRANSCRIPT_STORE_PORT");
  return TRANSCRIPT_STORE_PORT;
}`,
      problems: 1,
    },
    {
      title: "a port path written with backslashes is still in scope",
      file: "D:\\verdikt\\packages\\core\\src\\modules\\flows\\trigger.port.ts",
      source: `export type TriggerPort = { fire(): void };`,
      problems: [{ says: /trigger\.port\.ts/ }],
    },
  ],
});
