import { ServiceError } from "@/lib/services/errors";

/** HTTP/MCP message when callers still POST/PATCH/DELETE the legacy Issue API. */
export const ISSUE_WRITES_GONE =
  "Issue writes are deprecated. Open a ticket (POST /api/tickets) or update a backlog item (PATCH /api/backlog-items/:id).";

export function issueWritesGoneError() {
  return new ServiceError(ISSUE_WRITES_GONE, 410);
}
