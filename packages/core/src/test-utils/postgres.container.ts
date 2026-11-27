import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";

const POSTGRES_IMAGE = "postgres:18-alpine";

export async function startPostgres(): Promise<StartedPostgreSqlContainer> {
  try {
    return await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  } catch (error) {
    throw new Error(
      "The Postgres tests start a container through Testcontainers, so they need a running Docker daemon, such as Docker Desktop, Colima or OrbStack. The test environment finds the Docker Desktop and Colima sockets on its own; for another runtime, export DOCKER_HOST and, when the daemon runs in a VM, TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock.",
      { cause: error },
    );
  }
}
