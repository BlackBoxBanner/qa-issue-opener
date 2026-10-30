const STRUCTURED_CODE_RE = /^([A-Za-z0-9]+)-([A-Za-z0-9]+)-(\d+)$/;

export function parseStructuredTestCaseCode(code: string): {
  feature: string;
  page: string;
  number: number;
} | null {
  const match = STRUCTURED_CODE_RE.exec(code.trim());
  if (!match) return null;
  return {
    feature: match[1],
    page: match[2],
    number: Number.parseInt(match[3], 10),
  };
}

export function formatTestCaseNumber(n: number): string {
  return n < 100 ? String(n).padStart(2, "0") : String(n);
}

export function composeTestCaseCode(
  feature: string,
  page: string,
  number: number,
): string {
  return `${feature}-${page}-${formatTestCaseNumber(number)}`;
}

export function codePrefix(feature: string, page: string): string {
  return `${feature}-${page}-`;
}
