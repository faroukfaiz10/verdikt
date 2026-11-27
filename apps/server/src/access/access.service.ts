import { Injectable } from "@nestjs/common";
import { PATH_METADATA } from "@nestjs/common/constants";
import { DiscoveryService, MetadataScanner, Reflector } from "@nestjs/core";
import { type AnyContractRouter, isContractProcedure } from "@orpc/contract";
import type { Access } from "@repo/server-contract/access";

import { ACCESS_METADATA } from "~/access/access.decorator";
import {
  AccessPolicy,
  type AccessVerdict,
  type AccessViewer,
} from "~/access/access.policy";
import { ProcedureDeclaration } from "~/access/procedure-declaration";

@Injectable()
export class AccessService {
  public constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly policy: AccessPolicy,
  ) {}

  public decide(
    access: Access | null,
    viewer: AccessViewer | null,
  ): AccessVerdict {
    return this.policy.decide(access, viewer);
  }

  public assertDeclared(contract: AnyContractRouter): void {
    const undeclared = [
      ...this.undeclaredProcedures(contract, []),
      ...this.undeclaredRoutes(),
    ];
    if (undeclared.length > 0) {
      throw new Error(
        `Every route declares who may call it, as public, member or a permission, and these do not: ${undeclared.join(", ")}. Add \`.meta({ access })\` to the procedure or \`@Access(...)\` to the route.`,
      );
    }
  }

  private undeclaredProcedures(
    router: AnyContractRouter,
    path: string[],
  ): string[] {
    if (isContractProcedure(router)) {
      return new ProcedureDeclaration(router).access === null
        ? [`procedure ${path.join(".")}`]
        : [];
    }
    return Object.entries(router).flatMap(([key, child]) =>
      this.undeclaredProcedures(child, [...path, key]),
    );
  }

  private undeclaredRoutes(): string[] {
    return this.discovery.getControllers().flatMap((wrapper) => {
      const instance: unknown = wrapper.instance;
      const metatype: unknown = wrapper.metatype;
      if (typeof instance !== "object" || instance === null) {
        return [];
      }
      const prototype: unknown = Object.getPrototypeOf(instance);
      if (typeof prototype !== "object" || prototype === null) {
        return [];
      }
      return this.scanner
        .getAllMethodNames(prototype)
        .filter((name) =>
          this.isUndeclaredRoute({ prototype, controller: metatype, name }),
        )
        .map((name) => `route ${wrapper.name}.${name}`);
    });
  }

  private isUndeclaredRoute(route: {
    prototype: object;
    controller: unknown;
    name: string;
  }): boolean {
    const { prototype, controller, name } = route;
    const handler: unknown = Reflect.get(prototype, name);
    if (typeof handler !== "function") {
      return false;
    }
    const routePath: unknown =
      Reflect.getMetadata(PATH_METADATA, handler) ?? null;
    if (routePath === null) {
      return false;
    }
    const targets =
      typeof controller === "function" ? [handler, controller] : [handler];
    const access: unknown =
      this.reflector.getAllAndOverride<unknown>(ACCESS_METADATA, targets) ??
      null;
    return access === null;
  }
}
