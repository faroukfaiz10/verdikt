import { fileURLToPath } from "node:url";

import { configDefaults } from "vitest/config";

import { LONGER_THAN_ANY_TEST_TIMEOUT_MS } from "./wait-limit.mts";

interface IsolatedVitest {
  pool: "forks";
  setupFiles: string[];
  maxWorkers: string;
  expect: { poll: { timeout: number } };
}

interface ProjectTestConfig {
  name: string;
  include: string[];
  exclude?: string[];
  env?: Record<string, string>;
}

interface ProjectConfig {
  extends: true;
  test: ProjectTestConfig;
}

interface Suites {
  projects: ProjectConfig[];
}

interface SuitesOptions {
  unit: string[];
  integration?: string[];
  perf?: string[];
  alsoOnIntegration?: {
    name: string;
    include: string[];
    env: Record<string, string>;
  };
}

const SETUP = fileURLToPath(new URL("vitest-setup.mts", import.meta.url));

const UNIT_PROJECT = "unit";
const INTEGRATION_PROJECT = "integration";
const PERF_PROJECT = "perf";

const HALF_THE_CORES = "50%";
const MAX_WORKERS = process.env.VERDIKT_TEST_MAX_WORKERS ?? HALF_THE_CORES;

export function isolatedVitest(
  setupFiles: readonly string[] = [],
): IsolatedVitest {
  return {
    pool: "forks",
    setupFiles: [SETUP, ...setupFiles],
    maxWorkers: MAX_WORKERS,
    expect: { poll: { timeout: LONGER_THAN_ANY_TEST_TIMEOUT_MS } },
  };
}

export function testSuites({
  unit,
  integration = [],
  perf = [],
  alsoOnIntegration,
}: SuitesOptions): Suites {
  const apart = [...configDefaults.exclude, ...integration, ...perf];
  const projects: ProjectConfig[] = [
    {
      extends: true,
      test: { name: UNIT_PROJECT, include: unit, exclude: apart },
    },
  ];
  if (integration.length > 0) {
    projects.push({
      extends: true,
      test: { name: INTEGRATION_PROJECT, include: integration },
    });
  }
  if (alsoOnIntegration !== undefined) {
    projects.push({
      extends: true,
      test: {
        name: `${INTEGRATION_PROJECT}:${alsoOnIntegration.name}`,
        include: alsoOnIntegration.include,
        exclude: apart,
        env: alsoOnIntegration.env,
      },
    });
  }
  if (perf.length > 0) {
    projects.push({
      extends: true,
      test: { name: PERF_PROJECT, include: perf },
    });
  }
  return { projects };
}
