import { appDir } from "./lib/bench-app.js";
import { distRefusal } from "./lib/bench-gate.js";
import { readResults } from "./lib/bench-results.js";
import { readGitState } from "./lib/git-state.js";

const refusal = distRefusal({
  ...readGitState(appDir),
  measures: readResults(),
});
if (refusal !== null) {
  console.error(`package:dist refused: ${refusal}`);
  process.exit(1);
}
