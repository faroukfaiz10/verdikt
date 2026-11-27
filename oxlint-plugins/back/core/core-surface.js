export const runnerRole = "runner";

export const wiringRoles = ["module", runnerRole];

export const rootEntryRoles = ["module", "service", "config"];

export const sharedSuffixes = ["event", "exceptions"];

export const messageSuffixes = ["command", "query", "response.dto"];

const messageSource = new RegExp(
  `^@repo/core/modules/.+\\.(${messageSuffixes.map(escapeDot).join("|")})$`,
);

const messageSlot =
  /^@repo\/core\/modules\/[^/]+\/(commands\/([^/]+)\/\2\.command|queries\/([^/]+)\/\3\.query|(commands|queries)\/([^/]+)\/\5\.response\.dto)$/;

export function isCoreMessage(source) {
  return messageSource.test(source);
}

export function isCoreMessageInSlot(source) {
  return messageSlot.test(source);
}

function escapeDot(word) {
  return word.replaceAll(".", "\\.");
}
