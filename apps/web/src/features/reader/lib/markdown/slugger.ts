export type Slugger = { slug: (text: string) => string };

function baseSlug(text: string): string {
  const slug = text
    .toLowerCase()
    .replaceAll(/[`*_~]/g, "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
  return slug === "" ? "section" : slug;
}

export function createSlugger(): Slugger {
  const seen = new Map<string, number>();
  return {
    slug: (text) => {
      const base = baseSlug(text);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      return count === 1 ? base : `${base}-${count}`;
    },
  };
}
