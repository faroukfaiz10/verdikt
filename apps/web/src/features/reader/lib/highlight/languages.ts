const ALIASES: Readonly<Record<string, string>> = {
  astro: "",
  bash: "sh shell shellscript zsh",
  bat: "batch cmd",
  c: "h",
  clojure: "clj cljs cljc edn",
  cmake: "",
  codeowners: "",
  cpp: "c++ cc cxx hh hpp hxx",
  csharp: "c# cs",
  css: "postcss",
  csv: "",
  dart: "",
  diff: "patch",
  dockerfile: "docker containerfile",
  dotenv: "env",
  elixir: "ex exs",
  erlang: "erl hrl",
  fish: "",
  go: "golang",
  graphql: "gql",
  groovy: "gradle",
  haskell: "hs",
  hcl: "terraform tf tfvars",
  html: "htm",
  http: "",
  ini: "properties",
  java: "",
  javascript: "js mjs cjs",
  json: "jsonc",
  json5: "",
  jsonl: "",
  jsx: "",
  julia: "jl",
  just: "justfile",
  kotlin: "kt kts",
  latex: "tex",
  less: "",
  lua: "",
  makefile: "make mk",
  markdown: "md mdc",
  mdx: "",
  mermaid: "mmd",
  nginx: "",
  nix: "",
  ocaml: "ml mli",
  perl: "pl pm",
  php: "",
  powershell: "ps1 pwsh",
  prisma: "",
  proto: "protobuf",
  python: "py",
  r: "",
  ruby: "rb",
  rust: "rs",
  scala: "sbt",
  scss: "",
  sass: "",
  sql: "",
  svelte: "",
  swift: "",
  toml: "",
  tsv: "",
  tsx: "",
  typescript: "ts mts cts",
  vue: "",
  xml: "svg xsd xsl xslt",
  yaml: "yml",
  zig: "",
};

const FILE_NAMES: ReadonlyMap<string, string> = new Map([
  ["dockerfile", "dockerfile"],
  ["containerfile", "dockerfile"],
  ["makefile", "makefile"],
  ["justfile", "just"],
  ["codeowners", "codeowners"],
  [".env", "dotenv"],
]);

const LANGUAGES = new Map(
  Object.entries(ALIASES).flatMap(([language, aliases]) =>
    [language, ...aliases.split(" ").filter(Boolean)].map(
      (alias) => [alias, language] as const,
    ),
  ),
);

export function languageNamed(name: string): string | null {
  return LANGUAGES.get(name.toLowerCase()) ?? null;
}

export function languageOf(fileName: string): string | null {
  const name = (fileName.split("/").at(-1) ?? "").toLowerCase();
  const known =
    FILE_NAMES.get(name) ?? (name.startsWith(".env.") ? "dotenv" : null);
  if (known !== null) return known;
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? null : languageNamed(name.slice(dot + 1));
}
