import { z } from "zod";

import { documentPathRefusal } from "./document-path.js";

export const APP_LINK_CHANNELS = {
  stable: { scheme: "verdikt", productName: "Verdikt" },
  beta: { scheme: "verdikt-beta", productName: "Verdikt Beta" },
  test: { scheme: "verdikt-test", productName: "Verdikt Test" },
  dev: { scheme: "verdikt-dev", productName: "Verdikt-dev" },
} as const;

export type AppLinkChannel = keyof typeof APP_LINK_CHANNELS;

export const APP_LINK_SCHEMES = Object.values(APP_LINK_CHANNELS).map(
  (channel) => channel.scheme,
);

export const APP_LINK_KINDS = ["join", "reset"] as const;

export type AppLinkKind = (typeof APP_LINK_KINDS)[number];

export interface AppLink {
  kind: AppLinkKind;
  server: string;
  token: string;
}

export interface DocAppLink {
  kind: "doc";
  server: string;
  taskId: string;
  path: string;
}

const MAX_LENGTH = 2048;

const DOC_HOST = "doc";

const DOC_PARAMETERS = ["server", "task", "path"] as const;

const taskIdSchema = z.uuid();

function isAppLinkKind(value: string): value is AppLinkKind {
  return APP_LINK_KINDS.some((kind) => kind === value);
}

function isServerOrigin(server: string): boolean {
  const url = URL.parse(server);
  return (
    url !== null &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.origin === server
  );
}

function isDocLink(link: Omit<DocAppLink, "kind">): boolean {
  return (
    isServerOrigin(link.server) &&
    taskIdSchema.safeParse(link.taskId).success &&
    documentPathRefusal(link.path) === null
  );
}

function hasExactlyDocParameters(query: URLSearchParams): boolean {
  const keys = [...query.keys()];
  return (
    keys.length === DOC_PARAMETERS.length &&
    DOC_PARAMETERS.every((name) => query.getAll(name).length === 1)
  );
}

function isBareUrl(url: URL, scheme: string): boolean {
  return (
    url.protocol === `${scheme}:` &&
    (url.pathname === "" || url.pathname === "/") &&
    url.username === "" &&
    url.password === "" &&
    url.hash === ""
  );
}

export class AppLinkCodec {
  public readonly scheme: string;

  public constructor(channel: AppLinkChannel) {
    this.scheme = APP_LINK_CHANNELS[channel].scheme;
  }

  public build(link: AppLink): string {
    const query = new URLSearchParams({
      server: link.server,
      token: link.token,
    });
    return `${this.scheme}://${link.kind}?${query.toString()}`;
  }

  public parse(raw: string): AppLink | null {
    if (raw.length > MAX_LENGTH || !URL.canParse(raw)) {
      return null;
    }
    const url = new URL(raw);
    const server = url.searchParams.get("server");
    const token = url.searchParams.get("token");
    if (
      url.protocol !== `${this.scheme}:` ||
      !isAppLinkKind(url.hostname) ||
      (url.pathname !== "" && url.pathname !== "/") ||
      url.username !== "" ||
      url.password !== "" ||
      url.hash !== "" ||
      [...url.searchParams.keys()].length !== 2 ||
      server === null ||
      token === null
    ) {
      return null;
    }
    return { kind: url.hostname, server, token };
  }

  public buildDoc(link: Omit<DocAppLink, "kind">): string | null {
    if (!isDocLink(link)) {
      return null;
    }
    const query = new URLSearchParams({
      server: link.server,
      task: link.taskId,
      path: link.path,
    });
    const built = `${this.scheme}://${DOC_HOST}?${query.toString()}`;
    return built.length > MAX_LENGTH ? null : built;
  }

  public parseDoc(raw: string): DocAppLink | null {
    if (raw.length > MAX_LENGTH || !URL.canParse(raw)) {
      return null;
    }
    const url = new URL(raw);
    if (
      !isBareUrl(url, this.scheme) ||
      url.hostname !== DOC_HOST ||
      !hasExactlyDocParameters(url.searchParams)
    ) {
      return null;
    }
    const link = {
      server: url.searchParams.get("server") ?? "",
      taskId: url.searchParams.get("task") ?? "",
      path: url.searchParams.get("path") ?? "",
    };
    return isDocLink(link) ? { kind: DOC_HOST, ...link } : null;
  }
}
