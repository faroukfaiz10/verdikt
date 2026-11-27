import { isContractProcedure } from "@orpc/contract";
import { describe, expect, it } from "vitest";

import { type AccessMeta, PERMISSIONS } from "../src/access.js";
import { serverContract } from "../src/index.js";

interface DeclaredProcedure {
  name: string;
  meta: Partial<AccessMeta>;
  method: string | null;
  path: string | null;
}

function proceduresOf(
  router: object,
  prefix: string[] = [],
): DeclaredProcedure[] {
  return Object.entries(router).flatMap(([key, value]: [string, unknown]) => {
    const name = [...prefix, key];
    if (isContractProcedure(value)) {
      const { meta, route } = value["~orpc"];
      return [
        {
          name: name.join("."),
          meta: meta as Partial<AccessMeta>,
          method: route.method ?? null,
          path: route.path ?? null,
        },
      ];
    }
    return typeof value === "object" && value !== null
      ? proceduresOf(value, name)
      : [];
  });
}

const procedures = proceduresOf(serverContract);

describe("every procedure of the server contract", () => {
  it("is found", () => {
    expect(procedures.map((procedure) => procedure.name)).toContain(
      "compatibility.get",
    );
  });

  it.each(procedures)("$name declares who may call it", ({ meta }) => {
    expect(meta.access).toBeDefined();
    expect(meta.access).not.toBeNull();
    const access = meta.access;
    const known =
      access === "public" ||
      access === "member" ||
      (typeof access === "object" &&
        access !== null &&
        PERMISSIONS.includes(access.permission));
    expect(known).toBe(true);
  });

  it.each(procedures)(
    "$name declares its method and a path under /",
    ({ method, path }) => {
      expect(method).toMatch(/^(GET|POST)$/);
      expect(path).toMatch(/^\/[a-z0-9/-]+$/);
    },
  );

  it("gives each route to one procedure", () => {
    const routes = procedures.map(({ method, path }) => `${method} ${path}`);

    expect(new Set(routes).size).toBe(routes.length);
  });
});

describe("the member directory", () => {
  it("is readable by any member", () => {
    const directory = procedures.find(
      (procedure) => procedure.name === "members.directory",
    );

    expect(directory?.meta.access).toBe("member");
    expect(directory?.path).toBe("/members/directory");
  });

  it("leaves the full member list behind its permission", () => {
    const list = procedures.find(
      (procedure) => procedure.name === "members.list",
    );

    expect(list?.meta.access).toEqual({ permission: "member:list" });
  });
});
