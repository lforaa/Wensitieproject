export const MAX_TAGS = 5;
export const TREND_DAYS = 30;
export const TREND_LIMIT = 6;

/** "#Deprem " -> "deprem" (küçük harf, # yok, sadece harf/rakam/_ ) */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}_]/gu, '')
    .slice(0, 30);
}

/** "deprem, #seçim  ekonomi" -> ['deprem','seçim','ekonomi'] (en fazla MAX_TAGS) */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const part of input.split(/[,\s]+/)) {
    const t = normalizeTag(part);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}
