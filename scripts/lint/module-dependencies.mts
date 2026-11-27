const MODULES_ROOT = "packages/core/src/modules/";
const MODULE_IMPORT =
  /\b(?:from|import)\s*\(?\s*["']@repo\/core\/modules\/([a-z0-9-]+)\//g;
const GLOSSARY_LINK =
  /packages\/core\/src\/modules\/([a-z0-9-]+)\/GLOSSARY\.md$/;

const IMPLIED_MODULES = new Set(["clock", "config", "logging"]);

export type ModuleEdge = { provider: string; consumer: string };

export type MapRelationship = {
  line: number;
  from: string;
  to: string;
  both: boolean;
};

export type DependencyProblem = { line: number; reason: string };

function moduleOfPath(path: string): string | null {
  if (!path.startsWith(MODULES_ROOT)) return null;
  const [module, ...rest] = path.slice(MODULES_ROOT.length).split("/");
  return rest.length === 0 ? null : (module ?? null);
}

export function isModuleCode(path: string): boolean {
  return (
    moduleOfPath(path) !== null &&
    path.endsWith(".ts") &&
    !path.endsWith(".spec.ts") &&
    !path.endsWith(".d.ts")
  );
}

export function importedModules(source: string): string[] {
  return [
    ...new Set(
      [...source.matchAll(MODULE_IMPORT)].map(([, module = ""]) => module),
    ),
  ];
}

export function edgesInCode(
  files: { path: string; source: string }[],
): ModuleEdge[] {
  const edges = new Map<string, ModuleEdge>();
  for (const { path, source } of files) {
    const consumer = moduleOfPath(path);
    if (consumer === null || !isModuleCode(path)) continue;
    for (const provider of importedModules(source)) {
      if (provider === consumer || IMPLIED_MODULES.has(provider)) continue;
      edges.set(`${provider}>${consumer}`, { provider, consumer });
    }
  }
  return [...edges.values()].toSorted(
    (a, b) =>
      a.provider.localeCompare(b.provider) ||
      a.consumer.localeCompare(b.consumer),
  );
}

export function moduleOfGlossaryLink(link: string): string | null {
  return GLOSSARY_LINK.exec(link)?.[1] ?? null;
}

export function compareDependencies(options: {
  code: ModuleEdge[];
  relationships: MapRelationship[];
  folderOfName: Map<string, string>;
  relationshipsLine: number;
}): DependencyProblem[] {
  const { code, relationships, folderOfName, relationshipsLine } = options;
  const nameOfFolder = new Map(
    [...folderOfName].map(([name, folder]) => [folder, name]),
  );
  const real = new Set(
    code.map(({ provider, consumer }) => key(provider, consumer)),
  );
  const declared = new Set<string>();
  const problems: DependencyProblem[] = [];
  for (const relation of relationships) {
    const from = folderOfName.get(relation.from);
    const to = folderOfName.get(relation.to);
    if (from === undefined || to === undefined) continue;
    const pairs = relation.both
      ? [key(from, to), key(to, from)]
      : [key(from, to)];
    pairs.forEach((pair) => declared.add(pair));
    const unused = pairs.filter((pair) => !real.has(pair));
    if (unused.length > 0) {
      problems.push({
        line: relation.line,
        reason: `${describe(relation)} says ${unused.map((pair) => explain(pair, nameOfFolder)).join(" and ")}, but no file of that module imports the other; remove the bullet, or point it the way the imports go`,
      });
    }
  }
  for (const { provider, consumer } of code) {
    if (declared.has(key(provider, consumer))) continue;
    const providerName = nameOfFolder.get(provider) ?? provider;
    const consumerName = nameOfFolder.get(consumer) ?? consumer;
    problems.push({
      line: relationshipsLine,
      reason: `module \`${consumer}\` imports module \`${provider}\`, which the map does not say; add \`- **${providerName} → ${consumerName}**: <how ${consumerName} uses ${providerName}>\` under ## Relationships, or drop the import`,
    });
  }
  return problems;
}

function key(provider: string, consumer: string): string {
  return `${provider}>${consumer}`;
}

function explain(pair: string, nameOfFolder: Map<string, string>): string {
  const [provider = "", consumer = ""] = pair.split(">");
  return `\`${nameOfFolder.get(consumer) ?? consumer}\` uses \`${nameOfFolder.get(provider) ?? provider}\``;
}

function describe({ from, to, both }: MapRelationship): string {
  return `**${from} ${both ? "↔" : "→"} ${to}**`;
}
