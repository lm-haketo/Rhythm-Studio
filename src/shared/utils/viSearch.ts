/**
 * Accent-insensitive Vietnamese text normalization and search helpers.
 */

export function foldVietnamese(input: string): string {
  return input
    .normalize('NFC')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesViQuery(target: string, query: string): boolean {
  const foldedQuery = foldVietnamese(query);
  if (!foldedQuery) return true;
  const foldedTarget = foldVietnamese(target);
  const tokens = foldedQuery.split(' ');
  return tokens.every((token) => foldedTarget.includes(token));
}

export function matchesAnyViField(
  fields: ReadonlyArray<string | undefined | null>,
  query: string,
): boolean {
  const foldedQuery = foldVietnamese(query);
  if (!foldedQuery) return true;
  const combined = fields
    .filter((f): f is string => typeof f === 'string' && f.length > 0)
    .join(' ');
  if (!combined) return false;
  return matchesViQuery(combined, foldedQuery);
}
