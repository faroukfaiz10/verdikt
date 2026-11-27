export type FenceKind = "code" | "tree" | "diagram";

export type Fence = { language: string; code: string };

const FENCE_KINDS: Readonly<Record<string, FenceKind>> = {
  mermaid: "diagram",
};

const PLAIN = new Set(["", "text"]);

const TREE_GLYPHS = /[├└│]/;

export function fenceKindOf(fence: Fence): FenceKind {
  const kind = FENCE_KINDS[fence.language];
  if (kind !== undefined) return kind;
  return PLAIN.has(fence.language) && TREE_GLYPHS.test(fence.code)
    ? "tree"
    : "code";
}
