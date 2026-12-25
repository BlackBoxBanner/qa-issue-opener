# Implementation plan — Full PMS (ticket to release)

Engineering plan to implement the workflow in [REQUIREMENTS.md](./REQUIREMENTS.md) on the existing **Next.js 16 + Auth.js + Prisma 7 + PostgreSQL** codebase.

**Convention:** Test pure logic first (`src/lib/**/*.test.ts`), then API handlers, then UI (Vitest). Bump `PRISMA_CLIENT_REV` in `src/lib/db.ts` after schema changes. Do not edit the plan file in `.cursor/plans/`.

---

## Target architecture

```mermaid
flowchart TB
  subgraph intake [Intake]
    TicketAPI["/api/tickets"]
  end
  subgraph plan [Planning]
    BacklogAPI["/api/backlog-items"]
    SprintAPI["/api/sprints"]
  end
  subgraph execute [Execution]
    TaskAPI["/api/tasks"]
    StatusAPI["/api/tasks/id/status"]
  end
  subgraph qa [QA]
    TestCaseAPI["/api/test-cases"]
  end
  TicketAPI --> BacklogAPI
  BacklogAPI --> SprintAPI
  SprintAPI --> TaskAPI
  TaskAPI --> StatusAPI
  TaskAPI --> TestCaseAPI
```

**Workspace (v1):** `getCurrentWorkspace()` in new `src/lib/workspace.ts` returns the seeded workspace.

**Legacy bridge:** Existing `Issue` table may evolve into `BacklogItem` / `BUG` or gain parallel tables with a migration view; preferred approach below uses explicit models while mapping legacy rows to `BacklogItem` kind `BUG`.

---

## Data model (target Prisma)

### Enums

| Enum              | Values                                                                          |
| ----------------- | ------------------------------------------------------------------------------- |
| `Role`            | add `MANAGEMENT`                                                                |
| `TicketStatus`    | `OPEN`, `NEEDS_INFO`, `ACKNOWLEDGED`, `TRIAGED`, `SENT_TO_BACKLOG`, `CANCELLED` |
| `TicketType`      | `INCIDENT`, `REQUEST` (set at triage)                                           |
| `BacklogItemKind` | `PBI`, `BUG`                                                                    |
| `WorkSeverity`    | `COSMETIC`, `LOW`, `MEDIUM`, `HIGH`, `BLOCKER` (migrate from `IssueSeverity`)   |
| `TaskStatus`      | `TODO`, `IN_PROGRESS`, `IN_QA`, `FAILED_QA`, `DONE`, `CANCELLED`                |
| `SprintState`     | `PLANNED`, `ACTIVE`, `CLOSED`                                                   |
| `ReleaseStatus`   | `PLANNED`, `SHIPPED`, `CANCELLED`                                               |

### Models (new or extended)

| Model         | Key fields                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Workspace`   | `id`, `name`                                                                                                                                                                               |
| `Project`     | `workspaceId`, `key`, `name`, `status`                                                                                                                                                     |
| `Ticket`      | `projectId`, `title`, `description`, `status`, `openedById`, `acknowledgedById`, `acknowledgedAt`, `acknowledgementEffort`, `analysisNotes`, `ticketType`, `severity`, `backlogItemId`     |
| `BacklogItem` | `projectId`, `epicId`, `ticketId`, `kind`, `code`, `seq`, title, PBI fields, BUG fields, `severity`, `sprintId`, `sprintCompletedId`, `releaseId`, `rank`, `storyPoints`, `effortEstimate` |
| `Epic`        | `projectId`, `title`, `status`                                                                                                                                                             |
| `Sprint`      | `projectId`, `name`, `goal`, `startDate`, `endDate`, `state`                                                                                                                               |
| `Task`        | `backlogItemId`, `sprintId`, `projectId`, `ownerId`, `description`, `status`, `startDate`, `endDate`, `completedAt`, `developerEffort`, `qaEffort`, `releaseId`                            |
| `Release`     | `projectId`, `name`, `releaseDate`, `status`                                                                                                                                               |
| `TestCase`    | add optional `taskId`, keep `issueId` → migrate FK to `backlogItemId`                                                                                                                      |
| `ActivityLog` | extend `targetType` values: `ticket`, `backlog_item`, `task`                                                                                                                               |

**Chat / notifications:** `Message` and `Notification` gain optional `taskId` / `backlogItemId` (or polymorphic target) alongside legacy `issueId` during transition.

### Migration strategy for existing `Issue` rows

1. Create default workspace + project.
2. For each `Issue`, create `BacklogItem` kind `BUG` copying fields; keep `code`, `seq`, `statusHistory`.
3. Optional synthetic `Ticket` in `SENT_TO_BACKLOG` with `acknowledgedAt` from issue.
4. Map `Message` / `Notification` to `backlogItemId`.
5. Deprecate direct writes to `Issue` after cutover; keep read-only alias API until clients updated.

---

## Phase 1 — Foundation schema and severity

**Requirements:** PMS-WS-_, PMS-PRJ-_, PMS-BL-010–011, PMS-ADM-001

### Work

- Add `MANAGEMENT` to `Role` enum; seed demo user optional.
- Add `Workspace`, `Project`, `BacklogItem` (minimal), `Ticket` tables.
- Data migration from `Issue` → `BUG` backlog items.
- `src/lib/severity.ts`: map old enum labels to `WorkSeverity`.
- `src/lib/workspace.ts`, `src/lib/services/projects.ts`.

### Tests first

- `src/lib/severity-migration.test.ts`
- `src/lib/workspace.test.ts` (single workspace resolution)

### Exit

- `npm run db:migrate` + `npm test` green; legacy codes resolve on backlog detail.

---

## Phase 2 — Ticket intake and acknowledgement

**Requirements:** PMS-TKT-\*

### API

| Route                                 | Actions                                       |
| ------------------------------------- | --------------------------------------------- |
| `GET/POST /api/tickets`               | list (filters: my, status, project), create   |
| `GET/PATCH /api/tickets/[id]`         | detail, cancel                                |
| `POST /api/tickets/[id]/request-info` | `NEEDS_INFO` + message                        |
| `POST /api/tickets/[id]/acknowledge`  | `ACKNOWLEDGED` + effort                       |
| `POST /api/tickets/[id]/triage`       | type, severity, analysis, create backlog item |

### Permissions (`src/lib/permissions.ts`)

- `canCreateTicket(role)` → all authenticated.
- `canAcknowledgeTicket(role)` → all authenticated.
- `canTriageTicket(role)` → same as acknowledge.
- `canRespondToTicketInfo(userId, openerId)` → opener.

### UI

- `src/app/(app)/tickets/`, `tickets/new`, `tickets/[id]`
- Nav: Tickets under Work in [`app-shell.tsx`](../../src/components/layout/app-shell.tsx).

### State machine

- `src/lib/ticket-workflow.ts` + `ticket-workflow.test.ts`

### Notifications

- New types in `NotificationType`: `TICKET_NEEDS_INFO`, `TICKET_ACKNOWLEDGED`, `TICKET_TRIAGED`.

### Exit

- Full intake loop with effort on ack; MANAGEMENT sees own tickets.

---

## Phase 3 — Master backlog and PBI enrichment

**Requirements:** PMS-BL-_, PMS-EPC-_

### API

- `GET/POST /api/projects/[id]/backlog`
- `PATCH /api/backlog-items/[id]` — PBI fields, BUG fields, rank
- `GET/POST /api/projects/[id]/epics`

### UI

- `/projects/[id]/backlog` — PBI vs BUG columns or filters
- Backlog item detail (reuse/extend issue detail patterns)
- PM functional requirements editor on PBI

### Audit

- Extend [`src/lib/activity-log.ts`](../../src/lib/activity-log.ts) for backlog item targets.

### Exit

- Triaged tickets appear on master backlog; audit entries on edits.

---

## Phase 4 — Sprints (Tuesday, two weeks)

**Requirements:** PMS-SPR-\*

### Lib

- `src/lib/sprint-schedule.ts` — next Tuesday start, +14 days end; `sprint-schedule.test.ts`

### API

- `/api/projects/[id]/sprints` CRUD, start, close
- Enforce one active sprint per project

### UI

- Sprint list, sprint detail, PM drag-from-backlog into sprint

### Exit

- PM plans sprint; backlog items get `sprintId`.

---

## Phase 5 — Pull-to-task and board

**Requirements:** PMS-TSK-_, PMS-BRD-_

### API

- `POST /api/backlog-items/[id]/pull` — requires active sprint membership; creates `Task` `TODO`
- `PATCH /api/tasks/[id]`, `POST /api/tasks/[id]/status`
- Board data endpoint or reuse list with `view=board`

### Permissions

- `canPullBacklogItem(role)` → DEVELOPER, ADMIN
- `canUpdateTask(role, ownerId, userId)`

### UI

- `issues-board-view.tsx` → `tasks-board-view.tsx` (or dual mode during transition)
- Active sprint task list

### Exit

- Developer pull creates task; board shows task columns.

---

## Phase 6 — QA loop and test cases

**Requirements:** PMS-QA-\*

### API

- `POST /api/tasks/[id]/qa-handoff` → `IN_QA`
- `POST /api/tasks/[id]/qa-result` → pass `DONE` / fail `FAILED_QA` + qa effort
- Test case: `taskId`, `backlogItemId` on create/update

### Permissions

- `canHandoffToQa` → task owner or DEVELOPER
- `canTestTask` → QA, ADMIN

### UI

- Task detail QA panel; link test cases
- Fail notifies developer

### Exit

- Dev → QA → fail loop works; pass records completion date.

---

## Phase 7 — Releases and traceability

**Requirements:** PMS-REL-\*

### API

- `/api/projects/[id]/releases`
- Assign `releaseId` / release date on task DONE and backlog item completion

### UI

- Release list; PM assigns release on complete work

### Exit

- Reports filter by sprint + release (PMS-REL-003).

---

## Phase 8 — Effort and reports

**Requirements:** PMS-EFF-_, PMS-RPT-_

### Lib

- `src/lib/effort-aggregates.ts` — by project, sprint, stage
- `src/lib/sprint-report-stats.ts` — burndown + points (PBI)

### UI

- Extend [`progress/page.tsx`](<../../src/app/(app)/progress/page.tsx>), sprint report page
- Effort tables for PM/ADMIN

### Exit

- PMS-EFF-005 aggregates visible in UI.

---

## Phase 9 — Workspace seam, MCP, cleanup

**Requirements:** PMS-WS-003, PMS-ADM-004–005, PMS-NFR-\*

- Scope all services by `workspaceId`
- Update [`src/app/api/mcp/route.ts`](../../src/app/api/mcp/route.ts) tools for tickets/tasks
- Redirect `/issues` → project backlog or compatibility shim
- Remove or read-only `Issue` model after migration stable
- i18n: `en.ts` / `th.ts` for all ticket/backlog/task strings

---

## Permission matrix (summary)

| Action                | MANAGEMENT | QA  | DEVELOPER | PM  | ADMIN |
| --------------------- | ---------- | --- | --------- | --- | ----- |
| Open ticket           | Yes        | Yes | Yes       | Yes | Yes   |
| Ack / triage          | No         | Yes | Yes       | Yes | Yes   |
| Edit PBI requirements | No         | No  | No        | Yes | Yes   |
| Sprint plan           | No         | No  | No        | Yes | Yes   |
| Pull task             | No         | No  | Yes       | No  | Yes   |
| QA test task          | No         | Yes | No        | No  | Yes   |
| Manage users          | No         | No  | No        | No  | Yes   |

---

## File touch map

| Area                         | New / extended                           |
| ---------------------------- | ---------------------------------------- |
| `prisma/schema.prisma`       | Ticket, BacklogItem, Task, Release, Role |
| `src/lib/permissions.ts`     | Ticket, backlog, task gates              |
| `src/lib/ticket-workflow.ts` | State machine                            |
| `src/lib/sprint-schedule.ts` | Tuesday + 14d                            |
| `src/features/tickets/*`     | Intake UI                                |
| `src/features/backlog/*`     | PBI/BUG UI                               |
| `src/features/tasks/*`       | Task + board                             |
| `src/features/projects/*`    | Hub                                      |
| `src/i18n/messages/*.ts`     | All new copy                             |

---

## Testing matrix

| Phase | Unit tests                    | Manual smoke              |
| ----- | ----------------------------- | ------------------------- |
| 1     | severity-migration, workspace | Legacy issue opens as BUG |
| 2     | ticket-workflow               | Info request loop         |
| 3     | backlog rank helpers          | PBI edit audit            |
| 4     | sprint-schedule, sprint-rules | Tuesday sprint            |
| 5     | pull-task rules               | Board drag                |
| 6     | qa-result transitions         | Fail → dev                |
| 7     | release assignment            | Trace sprint+release      |
| 8     | effort-aggregates             | PM report                 |

Run `npm test` and `npm run lint` before merge; state what ran in PR description.

---

## Deployment

Unchanged: `npm run vercel-build`. Run migrations on staging with production snapshot before production.

---

## Risk register

| Risk                               | Mitigation                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| Dual Issue + BacklogItem confusion | Single write path after phase 3; feature flag                                    |
| Effort unit ambiguity              | Store minutes internally; display hours in UI                                    |
| Board drag vs QA statuses on BUG   | Board tasks only; BUG verification stays on backlog detail                       |
| Ticket intake too open             | Ack/triage limited to authenticated session + service checks in `permissions.ts` |

---

## Traceability

| Phase | Primary IDs                                  |
| ----- | -------------------------------------------- |
| 1     | PMS-WS, PMS-PRJ, PMS-BL-010–011, PMS-ADM-001 |
| 2     | PMS-TKT                                      |
| 3     | PMS-BL, PMS-EPC                              |
| 4     | PMS-SPR                                      |
| 5     | PMS-TSK, PMS-BRD                             |
| 6     | PMS-QA                                       |
| 7     | PMS-REL                                      |
| 8     | PMS-EFF, PMS-RPT                             |
| 9     | PMS-ADM, PMS-NFR                             |

---

## Supersedes

Previous implementation phases in this file that targeted `STORY`/`TASK`/`BUG` on `Issue` without tickets, tasks, or effort are **obsolete**. Use this document only for new work.
