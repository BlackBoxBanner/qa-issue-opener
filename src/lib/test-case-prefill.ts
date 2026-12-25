/** Prefill test-case fields from backlog / task context (PMS-QA-003). */

export function testCasePrefillFromBacklog(input: {
  title: string;
  kind: "PBI" | "BUG" | string;
  expectedResult?: string;
  functionalRequirements?: string;
}): { title: string; expectedResult: string } {
  const title = input.title.trim();
  let expectedResult = "";
  if (input.kind === "BUG" && input.expectedResult?.trim()) {
    expectedResult = input.expectedResult.trim();
  } else if (input.kind === "PBI" && input.functionalRequirements?.trim()) {
    expectedResult = input.functionalRequirements.trim();
  }
  return { title, expectedResult };
}