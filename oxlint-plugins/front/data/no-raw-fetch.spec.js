import { suite } from "../../kit/cases.js";
import { noRawFetch as rule } from "./no-raw-fetch.js";

const nestedContainer =
  "apps/web/src/features/artefacts/components/artefact-viewer.container.tsx";
const rawFetch = /^A raw fetch\(\) call sits in this file/;

suite(rule, {
  accepts: [
    {
      title: "fetch inside a feature api queries file",
      file: "apps/web/src/features/artefacts/api/artefacts.queries.ts",
      source: `export const loadArtefacts = () => fetch("/api/artefacts");`,
    },
    {
      title: "window.fetch inside a shared lib module",
      file: "apps/web/src/lib/download-artefact.ts",
      source: `export const download = (id) => window.fetch(\`/api/artefacts/\${id}\`);`,
    },
    {
      title: "a POST through fetch in a mutations file at a feature root",
      file: "apps/web/src/features/artefacts/artefact.mutations.ts",
      source: `export const upload = (body) => fetch("/api/artefacts", { method: "POST", body });`,
    },
    {
      title: "a container calling fetch on its own client",
      file: nestedContainer,
      source: `export const ArtefactViewer = ({ client }) => client.fetch("artefact");`,
    },
    {
      title: "a container checking typeof fetch without calling it",
      file: nestedContainer,
      source: `export const canDownload = typeof fetch === "function";`,
    },
    {
      title: "a container calling fetch through call",
      file: nestedContainer,
      source: `export const ArtefactViewer = () => fetch.call(null, "/api/artefacts");`,
    },
    {
      title: "a container reaching fetch through a deeper member chain",
      file: nestedContainer,
      source: `export const ArtefactViewer = (frame) => frame.window.fetch("/api/artefacts");`,
    },
    {
      title: "a container calling fetch through a computed access",
      file: nestedContainer,
      source: `export const ArtefactViewer = () => window["fetch"]("/api/artefacts");`,
    },
  ],
  rejects: [
    {
      title: "a container calling fetch",
      file: nestedContainer,
      source: `export const ArtefactViewer = () => fetch("/api/artefacts");`,
      problems: [{ says: rawFetch, line: 1, column: 37 }],
    },
    {
      title: "a container calling window.fetch",
      file: nestedContainer,
      source: `export const ArtefactViewer = () => window.fetch("/api/artefacts");`,
      problems: [{ says: /Put the request in `lib\/`, a queries file/ }],
    },
    {
      title: "a container calling globalThis.fetch",
      file: nestedContainer,
      source: `export const ArtefactViewer = () => globalThis.fetch("/api/artefacts");`,
      problems: [{ says: rawFetch }],
    },
    {
      title: "a worker at a feature root calling self.fetch as a statement",
      file: "apps/web/src/features/artefacts/thumbnail.worker.ts",
      source: `self.fetch("/api/artefacts/thumbnails");`,
      problems: [{ says: rawFetch, line: 1, column: 1 }],
    },
    {
      title: "a feature hooks file calling fetch",
      file: "apps/web/src/features/artefacts/hooks/use-artefact.ts",
      source: `export const useArtefact = () => fetch("/api/artefacts/1");`,
      problems: 1,
    },
    {
      title: "a local variable named fetch is still reported",
      file: nestedContainer,
      source: `const fetch = () => null;\nexport const ArtefactViewer = () => fetch();`,
      problems: 1,
    },
  ],
});
