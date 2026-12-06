/** Haber listelerinde ve haritada kaç günlük haber gösterilecek */
export const RECENT_DAYS = 5;

/** Son RECENT_DAYS günün başlangıcı (ISO) */
export function recentSince(): string {
  return new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000).toISOString();
}
