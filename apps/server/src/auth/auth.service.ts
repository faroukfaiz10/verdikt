import { randomBytes, randomUUIDv7 } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { DatabaseService } from "@repo/core/modules/database/database.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { ROLES } from "@repo/server-contract/access";
import type { Auth } from "better-auth";
import { z } from "zod";

import type { Viewer, ViewerResolver } from "~/access/viewer";
import { SESSION_TOKEN_LENGTH } from "~/auth/auth.constants";
import type { AuthLogLevel } from "~/auth/auth.options";
import { AuthSecretRepository } from "~/auth/database/auth-secret.repository";
import { PasswordCredential } from "~/auth/password-credential";
import { RolePermissions } from "~/auth/role-permissions";
import { SessionDevices } from "~/auth/session-device";
import { SessionGrant } from "~/auth/session-grant";

const SECRET_BYTES = 32;

const resolvedSessionSchema = z.object({
  session: z.object({
    id: z.string(),
    token: z.string(),
    credentialVersion: z.number(),
  }),
  user: z.object({
    id: z.string(),
    role: z.enum(ROLES),
    credentialVersion: z.number(),
  }),
});

interface StartedAuth {
  auth: Auth;
  handle: (request: IncomingMessage, response: ServerResponse) => Promise<void>;
  hashPassword: (password: string) => Promise<string>;
  sessionToken: () => string;
}

export interface SessionRequest {
  at: Date;
  device: { deviceName: string; appVersion: string };
}

export interface CredentialRequest {
  password: string;
  at: Date;
}

@Injectable()
export class AuthService implements ViewerResolver {
  readonly #permissions = new RolePermissions();

  readonly #devices = new SessionDevices();

  readonly #started = Promise.withResolvers<StartedAuth>();

  public constructor(
    private readonly database: DatabaseService,
    private readonly secrets: AuthSecretRepository,
    private readonly config: CoreConfigService,
    private readonly clock: ClockService,
    private readonly logger: LoggingService,
  ) {}

  public async start(): Promise<void> {
    const [
      { betterAuth },
      { toNodeHandler },
      { hashPassword, generateRandomString },
      { AuthOptions },
      { CookielessHandler },
    ] = await Promise.all([
      import("better-auth"),
      import("better-auth/node"),
      import("better-auth/crypto"),
      import("~/auth/auth.options"),
      import("~/auth/cookieless-handler"),
    ]);
    const secret = await this.secrets.ensure({
      value: randomBytes(SECRET_BYTES).toString("base64url"),
      at: this.clock.now(),
    });
    const options = new AuthOptions({
      db: this.database.forTables<unknown>(),
      secret,
      publicUrl: this.config.getPublicUrl(),
      log: (level, message) => this.log(level, message),
    });
    const auth = betterAuth(options.build());
    const context = await auth.$context;
    await context.checkSchema?.();
    const cookieless = new CookielessHandler((request) =>
      auth.handler(request),
    );
    this.#started.resolve({
      auth,
      handle: toNodeHandler((request) => cookieless.handle(request)),
      hashPassword,
      sessionToken: () =>
        generateRandomString(SESSION_TOKEN_LENGTH, "a-z", "A-Z", "0-9"),
    });
  }

  public async handleSignIn(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const { handle } = await this.#started.promise;
    await handle(request, response);
  }

  public async resolveViewer(headers: Headers): Promise<Viewer | null> {
    const authorization = headers.get("authorization");
    if (authorization === null) {
      return null;
    }
    const { auth } = await this.#started.promise;
    const found: unknown = await auth.api.getSession({
      headers: new Headers({ authorization }),
    });
    if (found === null) {
      return null;
    }
    const parsed = resolvedSessionSchema.safeParse(found);
    if (!parsed.success) {
      throw new Error(
        `a session could not be read (${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")})`,
      );
    }
    const { session, user } = parsed.data;
    if (session.credentialVersion !== user.credentialVersion) {
      const context = await auth.$context;
      await context.internalAdapter.deleteSession(session.token);
      return null;
    }
    return {
      memberId: user.id,
      role: user.role,
      sessionId: session.id,
      permissions: this.#permissions.of(user.role),
    };
  }

  public async passwordCredential({
    password,
    at,
  }: CredentialRequest): Promise<PasswordCredential> {
    const { hashPassword } = await this.#started.promise;
    return new PasswordCredential({
      id: randomUUIDv7(),
      passwordHash: await hashPassword(password),
      at,
    });
  }

  public async grantSession({
    at,
    device,
  }: SessionRequest): Promise<SessionGrant> {
    const { sessionToken } = await this.#started.promise;
    return new SessionGrant({
      id: randomUUIDv7(),
      token: sessionToken(),
      at,
      device: this.#devices.fromInput(device),
    });
  }

  private log(level: AuthLogLevel, message: string): void {
    this.logger[level](`auth: ${message}`);
  }
}
