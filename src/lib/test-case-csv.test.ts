import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  mapCsvPriority,
  mapCsvStatus,
  mapCsvTestedAt,
  parseHomeStoreCsv,
} from "./test-case-csv";

describe("test-case CSV helpers", () => {
  it("parses valid d/m/yyyy dates into YYYY-MM-DD", () => {
    assert.equal(mapCsvTestedAt("5/3/2026"), "2026-03-05");
    assert.equal(mapCsvTestedAt("29/02/2024"), "2024-02-29");
    assert.equal(mapCsvTestedAt(""), null);
  });

  it("rejects impossible calendar dates", () => {
    assert.equal(mapCsvTestedAt("31/02/2026"), null);
    assert.equal(mapCsvTestedAt("29/02/2025"), null);
    assert.equal(mapCsvTestedAt("31/04/2026"), null);
    assert.equal(mapCsvTestedAt("99/99/2026"), null);
  });

  it("maps statuses and priorities", () => {
    assert.equal(mapCsvStatus("Pass"), "PASS");
    assert.equal(mapCsvStatus("fail"), "FAIL");
    assert.equal(mapCsvStatus("ไม่ต้องเทส"), "SKIP");
    assert.equal(mapCsvStatus("unknown"), "NOT_RUN");
    assert.equal(mapCsvPriority("H"), "HIGH");
    assert.equal(mapCsvPriority("low"), "LOW");
    assert.equal(mapCsvPriority(""), "MEDIUM");
  });

  it("parses valid rows and drops invalid testedAt dates", () => {
    const csv = [
      "Test Case ID,Test Case Name,Pre-Condition,Test Case Description,Expected Result,Actual Result,Remarks,Status Check,Edit Priority,QA Test Date",
      "Auth-Login-01,Sign in with valid password,User exists,Submit form,Dashboard loads,,OK,Pass,High,31/02/2026",
    ].join("\n");
    const result = parseHomeStoreCsv(csv);
    assert.equal(result.errors.length, 0);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].code, "Auth-Login-01");
    assert.equal(result.rows[0].testedAt, null);
  });
});
