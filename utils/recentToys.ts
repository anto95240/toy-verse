export const RECENT_DAYS_OPTIONS = [7, 14, 30] as const;
export type RecentDays = (typeof RECENT_DAYS_OPTIONS)[number];
export const DEFAULT_RECENT_DAYS: RecentDays = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseRecentDays(value: string | number | null | undefined): RecentDays {
  const num = typeof value === "number" ? value : parseInt(String(value ?? ""), 10);
  if (num === 7 || num === 14 || num === 30) return num;
  return DEFAULT_RECENT_DAYS;
}

/** Retourne vrai si `createdAt` date de moins de `days` jours. */
export function isAddedWithinDays(
  createdAt: string | null | undefined,
  days: RecentDays,
  nowMs: number = Date.now()
): boolean {
  if (!createdAt) return false;
  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs <= days * DAY_MS;
}
