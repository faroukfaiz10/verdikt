export const MODULE = "lint-fixture-core";

export const ALIAS = `@repo/core/modules/${MODULE}`;

export const CONFIG_SERVICE = `import { CoreConfigService } from "@repo/core/modules/config/config.service";`;

export const ENTITY_BASE = `import { Entity } from "@repo/core/libs/ddd/entity.base";`;

export const NEST_MODULE = `import { Module } from "@nestjs/common";`;

export const STEP_ENTITY = `import type { StepEntity } from "@repo/core/modules/flow/domain/flow/step/step.entity";`;

export const lines = (...parts: string[]): string => `${parts.join("\n")}\n`;
