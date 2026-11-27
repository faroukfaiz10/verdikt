import { hasFolder, segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath, watchModuleSpecifiers } from "./linted-file.js";

const stubSpecifierEndings = [
  ".stub",
  ...["", "c", "m"].flatMap((flavour) =>
    ["js", "jsx", "ts", "tsx"].map((kind) => `.stub.${flavour}${kind}`),
  ),
];

export const noSupportFiles = {
  id: "no-support-files",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid Storybook, design-sync, fixture, mock, helper and harness files, and stub imports outside test files.",
    },
    schema: [],
  },
  create(context) {
    const path = readLintedPath(context);
    const fileName = segments(path).at(-1) ?? "";
    const wholeFileVisitors = reportOnWholeFile(
      context,
      diagnoseSupportFile(path, fileName),
    );
    if (mayImportStubs(fileName)) return wholeFileVisitors;
    return {
      ...wholeFileVisitors,
      ...watchModuleSpecifiers(
        (literal) => reportStubImport(context, literal),
        {
          includeTypeImports: true,
        },
      ),
    };
  },
};

function diagnoseSupportFile(path, fileName) {
  if (hasFolder(path, ".storybook")) {
    return "Storybook configuration has no place here anymore: the front apps dropped Storybook, so nothing reads this setup. Remove it and check those states with Testing Library inside a `*.spec.tsx`.";
  }
  if (hasFolder(path, ".design-sync")) {
    return "Leftover design-sync output (claude.ai/design): designs are no longer synced into the front apps, so this copy is stale. Remove it.";
  }
  if (containsAnyInfix(fileName, [".stories.", ".story."])) {
    return "Stories no longer run since Storybook was dropped, so nothing verifies the states this file shows. Assert them with Testing Library inside a spec, then remove this story.";
  }
  if (hasFolder(path, "__mocks__")) {
    return appendStubAdvice(
      "Files under `__mocks__` silently stand in for the real module across all specs, so a spec can go green against a fake none of its lines requested. Declare the mock right in the spec, through `vi.mock` with a factory.",
    );
  }
  if (
    containsAnyInfix(fileName, [
      ".stubs.",
      ".fixture.",
      ".fixtures.",
      ".mock.",
      ".mocks.",
    ])
  ) {
    return appendStubAdvice(
      "Fixture, mock and stubs suffixes are not how test data gets named in the front apps.",
    );
  }
  if (
    containsAnyInfix(fileName, [
      ".test-helpers.",
      ".test-utils.",
      ".test-data.",
    ])
  ) {
    return appendStubAdvice(
      "Test-helper suffixes are not an accepted home for test data.",
    );
  }
  if (containsAnyInfix(fileName, [".harness.", "-harness."])) {
    return appendStubAdvice(
      "A harness is a page someone drives by hand and no test executes, so whatever it covers may regress silently. Exercise the component through Testing Library, inside a `*.spec.tsx`.",
    );
  }
  return null;
}

function appendStubAdvice(problem) {
  return `${problem} Data reused across specs belongs in a \`*.stub.ts\` file that only specs load, or directly in the spec needing it.`;
}

function containsAnyInfix(fileName, infixes) {
  return infixes.some((infix) => fileName.includes(infix));
}

function mayImportStubs(fileName) {
  if (fileName.startsWith("vitest.setup.")) return true;
  return [".spec.", ".test.", ".stub."].some((marker) =>
    hasMarkerBeforeExtension(fileName, marker),
  );
}

function hasMarkerBeforeExtension(fileName, marker) {
  for (
    let found = fileName.indexOf(marker);
    found !== -1;
    found = fileName.indexOf(marker, found + 1)
  ) {
    const following = fileName[found + marker.length];
    if (following !== undefined && following !== ".") return true;
  }
  return false;
}

function reportStubImport(context, literal) {
  const specifier = literal.value;
  if (!stubSpecifierEndings.some((ending) => specifier.endsWith(ending)))
    return;
  context.report({
    node: literal,
    message: `\`${specifier}\` is a stub, and this file is not a test. Stubs carry test data reserved for specs; copy what production code needs into an ordinary module.`,
  });
}
