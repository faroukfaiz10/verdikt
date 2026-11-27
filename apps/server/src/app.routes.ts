export const routes = {
  health: "health",
  ready: "ready",
  invite: "invite/:token",
  reset: "reset/:token",
  document: "d/:taskId/*path",
} as const;
