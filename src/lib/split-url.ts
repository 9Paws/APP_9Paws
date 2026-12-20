export const PUBLIC_WEB_BASE_URL = (
  process.env.EXPO_PUBLIC_WEB_BASE_URL || 'https://app.ninepaws.dpdns.org'
).replace(/\/+$/, '');

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validate standard UUID strings across all versions (including v4 and v7).
 */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Ensure a shareToken is a real server-issued token and never a synthetic/local bill ID.
 */
export function isValidRealShareToken(
  token: unknown,
  billId?: string,
): token is string {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (trimmed.length < 4) return false;
  if (trimmed.startsWith('split-')) return false;
  if (billId && trimmed === billId.trim()) return false;
  return true;
}

/**
 * Build the canonical public bill URL from a verified real shareToken.
 * Returns null if the shareToken is missing or invalid.
 */
export function buildPublicBillUrl(
  shareToken: unknown,
  billId?: string,
): string | null {
  if (!isValidRealShareToken(shareToken, billId)) return null;
  return `${PUBLIC_WEB_BASE_URL}/bill/${encodeURIComponent(shareToken.trim())}`;
}
