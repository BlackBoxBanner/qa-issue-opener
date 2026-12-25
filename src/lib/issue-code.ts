/** Alternating lower/upper letters used as short-id prefixes after iss-9999. */
export const ISSUE_CODE_ALPHABET =
  "aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ";

const NUMERIC_MAX = 9999;
const BLOCK_SIZE = 999;
const RADIX = ISSUE_CODE_ALPHABET.length; // 52

/**
 * Convert a 1-based sequence number into a public short id.
 *
 * 1–9999 → iss-0001 … iss-9999
 * then blocks of 999 with letter prefixes: a001–a999, A001–A999, … Z999,
 * then aa001, aA001, ab001, …
 */
export function formatIssueCode(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) {
    throw new RangeError(`Issue seq must be a positive integer, got ${seq}`);
  }

  if (seq <= NUMERIC_MAX) {
    return `iss-${String(seq).padStart(4, "0")}`;
  }

  // 0-based index into the letter-block space
  const offset = seq - NUMERIC_MAX - 1;
  const blockIndex = Math.floor(offset / BLOCK_SIZE);
  const within = (offset % BLOCK_SIZE) + 1; // 1–999
  const prefix = encodePrefix(blockIndex);
  return `${prefix}${String(within).padStart(3, "0")}`;
}

/** Encode a 0-based block index as a base-52 prefix using ISSUE_CODE_ALPHABET. */
function encodePrefix(blockIndex: number): string {
  // Length grows like base-52: 0..51 → 1 char, 52..52+52²-1 → 2 chars, etc.
  let length = 1;
  let capacity = RADIX;
  let start = 0;

  while (blockIndex >= start + capacity) {
    start += capacity;
    length += 1;
    capacity *= RADIX;
  }

  let value = blockIndex - start;
  const chars: string[] = [];
  for (let i = 0; i < length; i++) {
    chars.unshift(ISSUE_CODE_ALPHABET[value % RADIX]!);
    value = Math.floor(value / RADIX);
  }
  return chars.join("");
}

/** True when the string looks like a short issue code (not a cuid). */
export function isIssueCode(value: string): boolean {
  const v = value.trim();
  if (/^iss-\d{4}$/i.test(v)) return true;
  // letter prefix (case-sensitive alphabet) + 3 digits
  return /^[aAbBcCdDeEfFgGhHiIjJkKlLmMnNoOpPqQrRsStTuUvVwWxXyYzZ]+\d{3}$/.test(
    v,
  );
}

/**
 * Normalize a public issue / backlog code for lookup.
 * `iss-NNNN` is stored lowercase; letter-block codes are case-sensitive.
 */
export function normalizeIssueLookupValue(idOrCode: string): string | null {
  const raw = idOrCode.trim();
  if (!raw) return null;
  if (/^iss-\d{4}$/i.test(raw)) return raw.toLowerCase();
  return raw;
}
