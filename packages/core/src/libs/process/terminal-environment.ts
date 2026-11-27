export const TERMINAL_NAME = "xterm-256color";
const DEFAULT_LANG = "en_US.UTF-8";
const COLOR_OFF = "0";
const COLOR_SWITCHES = new Set(["FORCE_COLOR", "CLICOLOR"]);

function turnsColourOff(key: string, value: string): boolean {
  return key === "NO_COLOR" || (COLOR_SWITCHES.has(key) && value === COLOR_OFF);
}

export function terminalEnvironment(
  env: Record<string, string>,
  programVersion: string,
): Record<string, string> {
  const kept = Object.fromEntries(
    Object.entries(env).filter(([key, value]) => !turnsColourOff(key, value)),
  );
  return {
    ...kept,
    TERM: TERMINAL_NAME,
    COLORTERM: "truecolor",
    TERM_PROGRAM: "Verdikt",
    TERM_PROGRAM_VERSION: programVersion,
    LANG:
      kept.LANG === undefined || kept.LANG === "" ? DEFAULT_LANG : kept.LANG,
  };
}
