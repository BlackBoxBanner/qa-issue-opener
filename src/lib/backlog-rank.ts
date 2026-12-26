/** Rank, reorder, and PBI story-point helpers (PMS-BL-003, PMS-BL-004, PMS-BL-009). */

export const MAX_STORY_POINTS = 55;
export const STORY_POINT_VALUES = [1, 2, 3, 5, 8, 13, 21, 34, 55] as const;
export type StoryPointValue = (typeof STORY_POINT_VALUES)[number];

export class BacklogRankError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BacklogRankError";
  }
}

export type RankedItem = { id: string; rank: number };

export function isStoryPointValue(
  value: number | null | undefined,
): value is number {
  return (
    value != null &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_STORY_POINTS
  );
}

/** Master backlog is unplanned work (sprintId null). */
export function isOnMasterBacklog(item: { sprintId: string | null }): boolean {
  return item.sprintId == null;
}

export function nextAppendRank(maxRank: number | null | undefined): number {
  if (maxRank == null || maxRank < 1) return 1;
  return maxRank + 1;
}

export function sortByRank<T extends RankedItem>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.id.localeCompare(b.id);
  });
}

export function idsInRankOrder(items: RankedItem[]): string[] {
  return sortByRank(items).map((item) => item.id);
}

export function ranksFromOrder(orderedIds: string[]): Map<string, number> {
  const seen = new Set<string>();
  const ranks = new Map<string, number>();
  for (let i = 0; i < orderedIds.length; i += 1) {
    const id = orderedIds[i]!;
    if (seen.has(id)) {
      throw new BacklogRankError("Duplicate backlog item in rank order");
    }
    seen.add(id);
    ranks.set(id, i + 1);
  }
  return ranks;
}

export function moveIdToIndex(
  orderedIds: readonly string[],
  movedId: string,
  toIndex: number,
): string[] {
  const from = orderedIds.indexOf(movedId);
  if (from === -1) {
    throw new BacklogRankError("Unknown backlog item");
  }
  const next = orderedIds.filter((id) => id !== movedId);
  const clamped = Math.max(0, Math.min(toIndex, next.length));
  next.splice(clamped, 0, movedId);
  return next;
}

/** 1-based rank position; values below 1 go first, above length go last. */
export function moveIdToRank(
  orderedIds: readonly string[],
  movedId: string,
  rank: number,
): string[] {
  return moveIdToIndex(orderedIds, movedId, rank - 1);
}

export function moveIdRelative(
  orderedIds: readonly string[],
  movedId: string,
  position: "before" | "after",
  anchorId: string,
): string[] {
  if (movedId === anchorId) return [...orderedIds];
  if (!orderedIds.includes(movedId)) {
    throw new BacklogRankError("Unknown backlog item");
  }
  const without = orderedIds.filter((id) => id !== movedId);
  const anchor = without.indexOf(anchorId);
  if (anchor === -1) {
    throw new BacklogRankError("Unknown backlog item");
  }
  const insertAt = position === "before" ? anchor : anchor + 1;
  without.splice(insertAt, 0, movedId);
  return without;
}

export function rankPatches(
  current: RankedItem[],
  orderedIds: string[],
): Array<{ id: string; rank: number }> {
  const nextRanks = ranksFromOrder(orderedIds);
  const currentById = new Map(current.map((item) => [item.id, item.rank]));
  const patches: Array<{ id: string; rank: number }> = [];
  for (const id of orderedIds) {
    const rank = nextRanks.get(id)!;
    if (currentById.get(id) !== rank) {
      patches.push({ id, rank });
    }
  }
  return patches;
}
