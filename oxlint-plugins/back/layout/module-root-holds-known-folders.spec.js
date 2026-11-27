import { suite } from "../../kit/cases.js";
import { moduleRootHoldsKnownFolders as rule } from "./module-root-holds-known-folders.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: ["sessions", "agent-runs"],
  files: { "sessions/recorder/recorder.runner.ts": "" },
});
const source = "export const sessionLimit = 4;";

suite(rule, {
  accepts: [
    {
      title: "an adapter two levels under adapters/",
      file: inCore("sessions/adapters/terminal/pty-terminal.adapter.ts"),
      source,
    },
    {
      title: "a repository nested under database/",
      file: inCore("sessions/database/transcript/transcript.repository.ts"),
      source,
    },
    {
      title: "a service at the module root",
      file: inCore("sessions/sessions.service.ts"),
      source,
    },
    {
      title: "an unknown folder in an app module",
      file: inApp("sessions/helpers/format-duration.ts"),
      source,
    },
    {
      title: "an unknown folder in a directory with no module file",
      file: inCore("drafts/helpers/format-duration.ts"),
      source,
    },
    {
      title: "a runner folder holding its runner",
      file: inCore("sessions/recorder/recorder.runner.spec.ts"),
      source,
    },
    {
      title: "a markdown note under a known folder",
      file: inCore("sessions/middleware/notes.md"),
      source,
    },
  ],
  rejects: [
    {
      title: "a folder whose runner carries another name",
      file: inCore("sessions/recording/recorder.runner.ts"),
      source,
      problems: [{ says: /holds no `recording\.runner\.ts`/ }],
    },
    {
      title: "a helpers/ folder at the module root",
      file: inCore("sessions/helpers/format-duration.ts"),
      source,
      problems: [{ says: /`sessions\/helpers\/` is not part of/ }],
    },
    {
      title: "a deep file under an unknown folder of a kebab-case module",
      file: inCore("agent-runs/utils/retry/backoff.ts"),
      source,
      problems: [{ says: /`agent-runs\/utils\/` is not/ }],
    },
    {
      title: "a json file under an unknown folder",
      file: inCore("sessions/scripts/seed.json"),
      source,
      problems: 1,
    },
  ],
});
