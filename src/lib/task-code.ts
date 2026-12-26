/** Human-readable task IDs from the sprint sheet: SP39-Task-001. */

export function formatTaskCode(sprintNumber: number, seq: number): string {
  if (!Number.isInteger(sprintNumber) || sprintNumber < 1) {
    throw new Error("Sprint number must be a positive integer");
  }
  if (!Number.isInteger(seq) || seq < 1) {
    throw new Error("Task sequence must be a positive integer");
  }
  return `SP${sprintNumber}-Task-${String(seq).padStart(3, "0")}`;
}

export function formatBacklogTaskCode(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) {
    throw new Error("Task sequence must be a positive integer");
  }
  return `BL-Task-${String(seq).padStart(3, "0")}`;
}

export function parseTaskCode(
  code: string,
): { sprintNumber: number; seq: number } | null {
  const match = /^SP(\d+)-Task-(\d+)$/.exec(code.trim());
  if (!match) return null;
  return {
    sprintNumber: Number(match[1]),
    seq: Number(match[2]),
  };
}
