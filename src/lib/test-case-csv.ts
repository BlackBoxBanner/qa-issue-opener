import { parse } from "csv-parse/sync";
import {
  composeTestCaseCode,
  parseStructuredTestCaseCode,
} from "@/lib/test-case-code";
import type { AppTestCasePriority, AppTestCaseStatus } from "@/lib/types";

export type ParsedTestCaseCsvRow = {
  row: number;
  code: string;
  feature: string;
  page: string;
  title: string;
  suite: string;
  precondition: string;
  steps: string;
  expectedResult: string;
  actualResult: string;
  remarks: string;
  status: AppTestCaseStatus;
  priority: AppTestCasePriority;
  platform: "ALL";
  sortOrder: number;
  testedAt: string | null;
};

export type TestCaseCsvParseError = {
  row: number;
  code?: string;
  message: string;
};

export type TestCaseCsvParseResult = {
  rows: ParsedTestCaseCsvRow[];
  errors: TestCaseCsvParseError[];
};

const HEADER_TEST_CASE_ID = "test case id";

const STATUS_MAP: Record<string, AppTestCaseStatus> = {
  pass: "PASS",
  warning: "WARNING",
  fail: "FAIL",
  ไม่ต้องเทส: "SKIP",
  "test ต่อไม่ได้": "BLOCKED",
  skip: "SKIP",
  blocked: "BLOCKED",
  not_run: "NOT_RUN",
  "not run": "NOT_RUN",
};

const PRIORITY_MAP: Record<string, AppTestCasePriority> = {
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
  h: "HIGH",
  m: "MEDIUM",
  l: "LOW",
};

function cell(row: string[], index: number | undefined): string {
  if (index === undefined) return "";
  return (row[index] ?? "").trim();
}

function isHeaderRow(row: string[]): boolean {
  const first = (row[0] ?? "").trim().toLowerCase();
  return first === HEADER_TEST_CASE_ID;
}

function isBlankRow(row: string[]): boolean {
  return row.every((value) => !value?.trim());
}

export function mapCsvStatus(raw: string): AppTestCaseStatus {
  const key = raw.trim();
  if (!key) return "NOT_RUN";
  return STATUS_MAP[key.toLowerCase()] ?? STATUS_MAP[key] ?? "NOT_RUN";
}

export function mapCsvPriority(raw: string): AppTestCasePriority {
  const key = raw.trim().toLowerCase();
  if (!key) return "MEDIUM";
  return PRIORITY_MAP[key] ?? "MEDIUM";
}

/** Parse d/m/yyyy or dd/mm/yyyy into YYYY-MM-DD, rejecting impossible calendar dates. */
export function mapCsvTestedAt(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

type ColumnIndex = {
  code: number;
  title: number;
  precondition: number;
  steps: number;
  expectedResult: number;
  actualResult: number;
  remarks: number;
  status: number;
  priority: number;
  testedAt: number;
};

function indexColumns(header: string[]): ColumnIndex | null {
  const normalized = header.map((h) => h.trim().toLowerCase());
  const find = (...names: string[]) => {
    for (const name of names) {
      const idx = normalized.indexOf(name);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const code = find("test case id");
  const title = find("test case name");
  if (code < 0 || title < 0) return null;

  return {
    code,
    title,
    precondition: find("pre-condition", "precondition"),
    steps: find("test case description", "steps"),
    expectedResult: find("expected result"),
    actualResult: find("actual result"),
    remarks: find("remarks"),
    status: find("status check", "status"),
    priority: find("edit priority", "priority"),
    testedAt: find("qa test date", "tested at"),
  };
}

/**
 * Parse Home Store–style CSV text into test-case rows.
 * Skips blank rows, section titles, and repeated headers.
 */
export function parseHomeStoreCsv(csvText: string): TestCaseCsvParseResult {
  const records = parse(csvText, {
    relax_column_count: true,
    skip_empty_lines: false,
    trim: false,
    bom: true,
  }) as string[][];

  const rows: ParsedTestCaseCsvRow[] = [];
  const errors: TestCaseCsvParseError[] = [];
  let columns: ColumnIndex | null = null;
  const suiteSortCounters = new Map<string, number>();

  for (let i = 0; i < records.length; i += 1) {
    const record = records[i] ?? [];
    const rowNumber = i + 1;

    if (isBlankRow(record)) continue;

    if (isHeaderRow(record)) {
      columns = indexColumns(record);
      if (!columns) {
        errors.push({
          row: rowNumber,
          message:
            "Unrecognized header row; expected Test Case ID and Test Case Name",
        });
      }
      continue;
    }

    if (!columns) {
      // Section title or preamble before first header — ignore.
      continue;
    }

    const codeRaw = cell(record, columns.code);
    if (!codeRaw) continue;

    const structured = parseStructuredTestCaseCode(codeRaw);
    if (!structured) {
      // Section labels like "Chat Footer ..." land in first column sometimes;
      // only error when it looks like a case id attempt.
      if (codeRaw.includes("-")) {
        errors.push({
          row: rowNumber,
          code: codeRaw,
          message: `Invalid Test Case ID "${codeRaw}"; expected Feature-Page-NN`,
        });
      }
      continue;
    }

    const title = cell(record, columns.title);
    if (!title) {
      errors.push({
        row: rowNumber,
        code: codeRaw,
        message: "Missing Test Case Name",
      });
      continue;
    }

    const suite = structured.feature;
    const sortOrder = (suiteSortCounters.get(suite) ?? 0) + 1;
    suiteSortCounters.set(suite, sortOrder);

    const canonicalCode = composeTestCaseCode(
      structured.feature,
      structured.page,
      structured.number,
    );

    rows.push({
      row: rowNumber,
      code: canonicalCode,
      feature: structured.feature,
      page: structured.page,
      title,
      suite,
      precondition: cell(record, columns.precondition),
      steps: cell(record, columns.steps),
      expectedResult: cell(record, columns.expectedResult),
      actualResult: cell(record, columns.actualResult),
      remarks: cell(record, columns.remarks),
      status: mapCsvStatus(cell(record, columns.status)),
      priority: mapCsvPriority(cell(record, columns.priority)),
      platform: "ALL",
      sortOrder,
      testedAt: mapCsvTestedAt(cell(record, columns.testedAt)),
    });
  }

  return { rows, errors };
}
