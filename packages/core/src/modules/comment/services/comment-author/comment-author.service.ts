import { Inject, Injectable } from "@nestjs/common";
import {
  ACCOUNT_NAME_PORT,
  type AccountNamePort,
} from "@repo/core/modules/comment/adapters/account-name/account-name.port";
import { PreferenceService } from "@repo/core/modules/preference/preference.service";
import { ServerService } from "@repo/core/modules/server/server.service";

const NAMELESS_AUTHOR = "You";

export interface CommentAuthor {
  id: string;
  orgId: string;
  name: string;
}

export interface CommentNaming {
  author: CommentAuthor;
  memberNames: ReadonlyMap<string, string>;
}

@Injectable()
export class CommentAuthorService {
  #name: Promise<string> | null = null;

  public constructor(
    private readonly preferences: PreferenceService,
    @Inject(ACCOUNT_NAME_PORT) private readonly accountName: AccountNamePort,
    private readonly server: ServerService,
  ) {}

  public async naming(at: Date): Promise<CommentNaming> {
    const [author, memberNames] = await Promise.all([
      this.current(at),
      this.server.memberNames(),
    ]);
    return { author, memberNames };
  }

  public async current(at: Date): Promise<CommentAuthor> {
    const [identity, name] = await Promise.all([
      this.preferences.writeIdentity(at),
      this.name(),
    ]);
    return { id: identity.owner, orgId: identity.orgId, name };
  }

  private name(): Promise<string> {
    this.#name ??= this.accountName
      .read()
      .then((name) => name ?? NAMELESS_AUTHOR)
      .catch((error: unknown) => {
        this.#name = null;
        throw error;
      });
    return this.#name;
  }
}
