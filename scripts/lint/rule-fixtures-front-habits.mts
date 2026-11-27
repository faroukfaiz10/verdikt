import { component } from "./rule-fixtures-front-kit.mts";
import { type Sample } from "./rule-fixtures-kit.mts";

const rawButtonSource = (name: string): string =>
  `export function ${name}({ onRetry }: { onRetry: () => void }) {\n  return <button type="button" onClick={onRetry} />;\n}\n`;

export function forbiddenElements(slice: string, site: string): Sample[] {
  return [
    {
      guards:
        "a feature component renders a raw button instead of the design-system Button",
      path: `${slice}/components/lint-fixture-component-element.tsx`,
      source: rawButtonSource("LintFixtureRetryTask"),
      fires: ["react/forbid-elements"],
      silent: [],
    },
    {
      guards:
        "a feature component renders a raw h4 instead of a design-system title",
      path: `${slice}/components/lint-fixture-heading-element.tsx`,
      source: component("LintFixtureAgentHeading", `  return <h4>Agent</h4>;`),
      fires: ["react/forbid-elements"],
      silent: [],
    },
    {
      guards: "a root component of components/ renders a raw anchor",
      path: `${site}/components/lint-fixture-component-element.tsx`,
      source: component("LintFixtureHomeLink", `  return <a href="/" />;`),
      fires: ["react/forbid-elements"],
      silent: [],
    },
    {
      guards: "components/ui wraps the raw elements",
      path: `${site}/components/ui/lint-fixture-component-element.tsx`,
      source: rawButtonSource("LintFixtureUiRetry"),
      silent: ["react/forbid-elements"],
      fires: [],
    },
  ];
}

export function accessibility(slice: string, site: string): Sample[] {
  return [
    {
      guards:
        "a feature component makes a div clickable, which a keyboard cannot reach or press",
      path: `${slice}/components/lint-fixture-clickable-div.tsx`,
      source: `export function LintFixtureTaskRow({ onOpen }: { onOpen: () => void }) {\n  return <div onClick={onOpen}>Task</div>;\n}\n`,
      fires: [
        "jsx-a11y/click-events-have-key-events",
        "jsx-a11y/no-static-element-interactions",
      ],
      silent: [],
    },
    {
      guards: "a feature component renders an image without alternative text",
      path: `${slice}/components/lint-fixture-image-alt.tsx`,
      source: component(
        "LintFixtureAgentAvatar",
        `  return <img src="/agent.png" />;`,
      ),
      fires: ["jsx-a11y/alt-text"],
      silent: [],
    },
    {
      guards:
        "a feature component moves focus on mount through a design-system input",
      path: `${slice}/components/lint-fixture-autofocus.tsx`,
      source: component(
        "LintFixtureTaskTitle",
        `  return <Input autoFocus />;`,
        `import { Input } from "~/components/ui/input";\n`,
      ),
      fires: ["jsx-a11y/no-autofocus"],
      silent: [],
    },
    {
      guards: "a feature component reorders the tab sequence",
      path: `${slice}/components/lint-fixture-tabindex.tsx`,
      source: component(
        "LintFixtureTaskSummary",
        `  return <section tabIndex={1}>Summary</section>;`,
      ),
      fires: ["jsx-a11y/tabindex-no-positive"],
      silent: [],
    },
    {
      guards:
        "components/ui groups a control and its addons in a div with role group, which has no matching element",
      path: `${site}/components/ui/lint-fixture-group.tsx`,
      source: component("LintFixtureUiGroup", `  return <div role="group" />;`),
      silent: ["jsx-a11y/prefer-tag-over-role"],
      fires: [],
    },
  ];
}

function complexityBody(): string {
  const checks = Array.from(
    { length: 25 },
    (_, step) => `  if (steps === ${step}) {\n    return "step-${step}";\n  }`,
  );
  return `export function lintFixtureFlowStepLabel(steps: number): string {\n${checks.join("\n")}\n  return "done";\n}\n`;
}

export function languageRules(slice: string): Sample[] {
  const lib = `${slice}/lib`;
  return [
    {
      guards: "a nullable value is compared to null loosely",
      path: `${lib}/lint-fixture-eqeqeq.ts`,
      source: `export function lintFixtureHasBranch(branch: string | null): boolean {\n  return branch != null;\n}\n`,
      fires: ["eslint/eqeqeq"],
      silent: [],
    },
    {
      guards: "one function grows past the branch budget",
      path: `${lib}/lint-fixture-complexity.ts`,
      source: complexityBody(),
      fires: ["eslint/complexity"],
      silent: [],
    },
    {
      guards: "an optional value is forced non-null",
      path: `${lib}/lint-fixture-non-null.ts`,
      source: `export function lintFixtureWorktreePath(path?: string): string {\n  return path!;\n}\n`,
      fires: ["typescript/no-non-null-assertion"],
      silent: [],
    },
    {
      guards: "a parameter is typed any",
      path: `${lib}/lint-fixture-explicit-any.ts`,
      source: `export function lintFixtureCommentText(comment: any): string {\n  return String(comment);\n}\n`,
      fires: ["typescript/no-explicit-any"],
      silent: [],
    },
    {
      guards: "a switch over a union hides an unhandled member behind default",
      path: `${lib}/lint-fixture-switch-exhaustiveness.ts`,
      source: `type LintFixtureFlowState = "running" | "finished";\n\nexport function lintFixtureFlowLabel(state: LintFixtureFlowState): string {\n  switch (state) {\n    case "running":\n      return "Running";\n    default:\n      return "Other";\n  }\n}\n`,
      fires: ["typescript/switch-exhaustiveness-check"],
      silent: [],
    },
    {
      guards: "a deprecated DOM method is called",
      path: `${lib}/lint-fixture-deprecated.ts`,
      source: `export function lintFixtureFollowTheme(query: MediaQueryList, onChange: () => void): void {\n  query.addListener(onChange);\n}\n`,
      fires: ["typescript/no-deprecated"],
      silent: [],
    },
    {
      guards: "one module is imported by two statements",
      path: `${lib}/lint-fixture-duplicates.ts`,
      source: `import { basename } from "node:path";\nimport { extname } from "node:path";\n\nexport const lintFixtureArtefactName = [basename, extname];\n`,
      fires: ["import/no-duplicates"],
      silent: [],
    },
    {
      guards: "a file name is not kebab-case",
      path: `${lib}/LintFixtureCase.ts`,
      source: `export const lintFixtureCaseAgent = "agent-1";\n`,
      fires: ["unicorn/filename-case"],
      silent: [],
    },
    {
      guards: "a spec asserts only inside a branch",
      path: `${lib}/lint-fixture-conditional.spec.ts`,
      source: `import { expect, it } from "vitest";\n\nit("keeps a closed session closed", () => {\n  const closed = Date.now() < 0;\n  if (closed) {\n    expect(closed).toBe(true);\n  }\n});\n`,
      fires: ["vitest/no-conditional-expect"],
      silent: [],
    },
    {
      guards: "a spec declares its case with test instead of it",
      path: `${lib}/lint-fixture-test-it.spec.ts`,
      source: `import { expect, test } from "vitest";\n\ntest("counts the comments of a task", () => {\n  expect([1, 2]).toHaveLength(2);\n});\n`,
      fires: ["vitest/consistent-test-it"],
      silent: [],
    },
  ];
}

const roleParagraph = (name: string, classes: string): string =>
  `export function ${name}({ label }: { label: string }) {\n  return <p className="${classes}">{label}</p>;\n}\n`;

export function textRoles(slice: string, site: string): Sample[] {
  return [
    {
      guards: "a text gets a hand-written size and grey",
      path: `${slice}/components/lint-fixture-raw-text-style.tsx`,
      source: roleParagraph(
        "LintFixtureSessionMeta",
        "text-xs text-muted-foreground",
      ),
      fires: ["verdikt-design-system/no-raw-text-style"],
      silent: [],
    },
    {
      guards: "a text gets a hand-written size",
      path: `${slice}/components/lint-fixture-raw-text-size.tsx`,
      source: roleParagraph("LintFixtureTaskTitle", "text-sm"),
      fires: ["verdikt-design-system/no-raw-text-style"],
      silent: [],
    },
    {
      guards: "components/ui sets the sizes the text roles build on",
      path: `${site}/components/ui/lint-fixture-text-size.tsx`,
      source: roleParagraph("LintFixtureUiText", "text-sm"),
      silent: ["verdikt-design-system/no-raw-text-style"],
      fires: [],
    },
    {
      guards: "a text role is turned grey by hand",
      path: `${slice}/components/lint-fixture-grey-text-role.tsx`,
      source: roleParagraph(
        "LintFixtureCommentBody",
        "text-body text-muted-foreground",
      ),
      fires: ["verdikt-design-system/no-raw-text-style"],
      silent: [],
    },
    {
      guards: "a text role is resized by hand",
      path: `${slice}/components/lint-fixture-resized-text-role.tsx`,
      source: roleParagraph("LintFixtureArtefactName", "text-body text-lg"),
      fires: ["verdikt-design-system/no-raw-text-style"],
      silent: [],
    },
  ];
}

export function themeColours(slice: string, site: string): Sample[] {
  return [
    {
      guards: "a text takes a palette colour instead of a theme colour",
      path: `${slice}/components/lint-fixture-raw-color.tsx`,
      source: component(
        "LintFixtureFailedFlow",
        `  return <p className="text-rose-600" />;`,
      ),
      fires: ["verdikt-design-system/no-raw-color"],
      silent: [],
    },
    {
      guards: "a text takes a CSS colour keyword through style",
      path: `${slice}/components/lint-fixture-raw-color-name.tsx`,
      source: component(
        "LintFixtureAgentStatus",
        `  return <p style={{ color: "tomato" }} />;`,
      ),
      fires: ["verdikt-design-system/no-raw-color"],
      silent: [],
    },
    {
      guards:
        "the design system paints a raw colour, which components/ui is not exempt from",
      path: `${site}/components/ui/lint-fixture-raw-color.tsx`,
      source: component(
        "LintFixtureUiOverlay",
        `  return <p className="bg-black/50" />;`,
      ),
      fires: ["verdikt-design-system/no-raw-color"],
      silent: [],
    },
  ];
}

const inertMotionSource = (name: string): string =>
  component(
    name,
    `  return <svg className="animate-spin motion-reduce:animate-pulse" />;`,
  );

export function reducedMotion(slice: string, site: string): Sample[] {
  return [
    {
      guards:
        "a feature component gives reduced motion an animation the global reset freezes",
      path: `${slice}/components/lint-fixture-inert-motion-reduce.tsx`,
      source: inertMotionSource("LintFixtureRunSpinner"),
      fires: ["verdikt-design-system/no-inert-motion-reduce"],
      silent: [],
    },
    {
      guards:
        "the design system gives reduced motion an animation the global reset freezes, which components/ui is not exempt from",
      path: `${site}/components/ui/lint-fixture-inert-motion-reduce.tsx`,
      source: inertMotionSource("LintFixtureUiSpinner"),
      fires: ["verdikt-design-system/no-inert-motion-reduce"],
      silent: [],
    },
  ];
}

export function terminalEscapeHatches(slice: string, site: string): Sample[] {
  return [
    {
      guards:
        "a file other than the xterm factory registers an OSC handler and turns off bracketed paste",
      path: `${slice}/lib/lint-fixture-xterm.ts`,
      source: `type LintFixtureTerminal = {\n  parser: { registerOscHandler(code: number, handler: (data: string) => boolean): void };\n};\n\nexport function lintFixtureWatchClipboard(term: LintFixtureTerminal): void {\n  term.parser.registerOscHandler(52, () => true);\n}\n\nexport const lintFixtureTerminalOptions = { ignoreBracketedPasteMode: true };\n`,
      fires: ["verdikt-terminal/xterm-escape-hatches-stay-in-the-factory"],
      silent: [],
    },
    {
      guards:
        "a slice imports @xterm/addon-clipboard, which answers clipboard reads",
      path: `${slice}/lib/lint-fixture-xterm-clipboard.ts`,
      source: `import { ClipboardAddon } from "@xterm/addon-clipboard";\n\nexport const lintFixtureClipboardAddon = ClipboardAddon;\n`,
      fires: ["boundaries/dependencies"],
      silent: [],
    },
    {
      guards:
        "the design system imports @xterm/addon-clipboard, which no element may use",
      path: `${site}/components/ui/lint-fixture-xterm-clipboard.tsx`,
      source: `import { ClipboardAddon } from "@xterm/addon-clipboard";\n\nexport const lintFixtureUiClipboardAddon = ClipboardAddon;\n`,
      fires: ["boundaries/dependencies"],
      silent: [],
    },
  ];
}
