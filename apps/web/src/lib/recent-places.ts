export type Place = { taskId: string; sessionId: string | null };

const RECENT_KEY = "verdikt:recent-places";

const KEPT = 12;

function isPlace(value: unknown): value is Place {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const taskId: unknown = Reflect.get(value, "taskId");
  const sessionId: unknown = Reflect.get(value, "sessionId");
  return (
    typeof taskId === "string" &&
    (sessionId === null || typeof sessionId === "string")
  );
}

export function samePlace(place: Place, other: Place | null): boolean {
  return (
    other !== null &&
    place.taskId === other.taskId &&
    place.sessionId === other.sessionId
  );
}

export function recentPlaces(): readonly Place[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(RECENT_KEY) ?? "[]",
    );
    if (!Array.isArray(stored)) {
      return [];
    }
    return stored
      .filter(isPlace)
      .map(({ taskId, sessionId }) => ({ taskId, sessionId }));
  } catch {
    return [];
  }
}

export function rememberPlace(place: Place): void {
  const kept = [
    { taskId: place.taskId, sessionId: place.sessionId },
    ...recentPlaces().filter((other) => !samePlace(other, place)),
  ].slice(0, KEPT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(kept));
  } catch {
    return;
  }
}
