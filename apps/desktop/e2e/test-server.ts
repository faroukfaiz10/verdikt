import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HOST_ENV } from "@repo/host/host-protocol";

export type TestServerScript = {
  answers: "ok" | "unreachable";
  organisation: string;
  release: string;
  protocol: number;
  appFloor: { protocol: number; release: string };
  accounts: {
    email: string;
    password: string;
    role: "owner" | "admin" | "member";
  }[];
  devices: {
    id: string;
    name: string;
    appVersion: string;
    signedInAt: string;
    lastActiveAt: string;
  }[];
  session: "valid" | "revoked";
  links: {
    token: string;
    kind: "invitation" | "first-admin" | "reset";
    state: "valid" | "used" | "expired";
    invitedBy: string | null;
    email: string | null;
  }[];
  members: {
    id: string;
    name: string;
    email: string;
    role: "owner" | "admin" | "member";
    deviceCount: number;
  }[];
  issues: { invitation: string; reset: string };
};

export const NORTHWIND: TestServerScript = {
  answers: "ok",
  organisation: "Northwind",
  release: "0.1.0",
  protocol: 1,
  appFloor: { protocol: 1, release: "0.1.0" },
  accounts: [
    { email: "alex@northwind.dev", password: "correct-horse", role: "member" },
  ],
  devices: [],
  session: "valid",
  links: [],
  members: [],
  issues: { invitation: "k7Qm2x9RtVbA4nLp", reset: "Zp4cW8sJ1uYd6HqE" },
};

export class TestServer {
  public readonly env: Record<string, string>;
  private readonly file: string;
  private writes = 0;

  public constructor(directory: string) {
    mkdirSync(directory, { recursive: true });
    this.file = join(directory, "test-server.json");
    this.env = { [HOST_ENV.testServer]: this.file };
  }

  public write(script: TestServerScript): void {
    this.writes += 1;
    const temporary = `${this.file}.${String(this.writes)}.tmp`;
    writeFileSync(temporary, JSON.stringify(script));
    renameSync(temporary, this.file);
  }
}
