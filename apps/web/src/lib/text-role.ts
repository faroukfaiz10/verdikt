import type { ClassValue } from "cn";

import { cn } from "~/lib/cn";

export function withTextRole(
  role: string | undefined,
  ...classes: ClassValue[]
): string {
  const merged = cn(...classes);
  return role === undefined ? merged : `${merged} ${role}`;
}
