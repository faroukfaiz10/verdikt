export const FRONT_FAMILIES = [
  "text-roles",
  "theme-colours",
  "inline-styles",
  "arbitrary-values",
  "static-classes",
  "restyle",
  "forbidden-elements",
  "declarations-first",
  "unified-radix",
  "presentation-components",
  "hand-made-surfaces",
  "conditional-variants",
  "unknown-classes",
  "design-system-bypass",
  "accessibility",
  "reduced-motion",
  "terminal",
] as const;

export type FrontFamily = (typeof FRONT_FAMILIES)[number];

export type FrontApp = {
  config: string;
  scope: string;
  families: ReadonlySet<FrontFamily>;
  generatedHooks: string | null;
};

export const SLICE = "lint-fixture-slice";

export const NEIGHBOUR = "lint-fixture-neighbour";

export const NEIGHBOUR_ENTRY = `${NEIGHBOUR}.container`;

export const AGENT_QUERIES = "lint-fixture-current-agent.queries";

export const component = (name: string, body: string, head = ""): string =>
  `${head}${head ? "\n" : ""}export function ${name}() {\n${body}\n}\n`;

export const UI_BUTTON = `import { LintFixtureButton as Button } from "~/components/ui/lint-fixture-button";\n`;
