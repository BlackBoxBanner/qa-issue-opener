# PMS build log

Append-only log for Multitask / implementation work. One section per **completed** phase (or notable blocked attempt).

**Related:** [PHASE_STATUS.md](./PHASE_STATUS.md) · [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) · [MULTITASK_BUILD_PROMPT.md](./MULTITASK_BUILD_PROMPT.md)

---

## How to write an entry

Copy the template below, fill it in, paste **above** older entries (newest first).

```markdown
### Phase N — Short name (YYYY-MM-DD)

**Status:** done | blocked
**Agent / session:** (optional identifier)

**Requirements covered:** PMS-… (list IDs)

**Shipped (summary):**

- …

**Schema / migration:** (yes/no; migration name if any)

**Tests run:**

- `npm test` — pass | fail (note fixes)
- `npm run lint` — pass | fail | skipped (reason)

**New / notable tests:**

- `src/lib/….test.ts` — …

**Deviations from plan:** (none, or explain)

**Known gaps / follow-ups:**

- …
```

---

## Entries

### QA and developer work flow (2026-12-23)

**Status:** done

**Requirements covered:** PMS-QA-006, PMS-QA-007, PMS-TSK-001 (partial UX), PMS-BL-001 deviation

**Shipped (summary):**

- QA `/report` **Needs testing** queue (`IN_QA` tasks); developer `/dashboard` **Ready to pull** and **My work**
- Task page shows backlog + ticket intake read-only; QA fail note on `FAILED_QA`
- Pull/re-pull creates `IN_PROGRESS` and navigates to `/tasks/[id]`; test-case create returns via `returnTo`
- QA/ADMIN **New issue** posts a **BUG** to master backlog (`/issues/new`); no ticket

**Schema / migration:** no

**Tests run:**

- `npm test` — pass
- `npm run lint` — fail on pre-existing `ticket-detail-client` effect (unchanged in this work)

**Deviations from plan:** PMS-BL-001 — QA may create a BUG on the master backlog without a ticket.

---

### Two-phase ticket acknowledging with timed effort (2026-12-23)

**Status:** done

**Requirements covered:** PMS-TKT-003, PMS-TKT-005, PMS-TKT-006

**Shipped (summary):**

- `ACKNOWLEDGING` status with exclusive claimant; begin / release / complete APIs; effort from session timestamps
- Acknowledger edits title, description, analysis during session; triage unchanged after `ACKNOWLEDGED`

**Schema / migration:** yes — `20261223300000_ticket_acknowledging_session`; `PRISMA_CLIENT_REV` → 19

**Tests run:**

- `npm test` — pass

---

### Policy — Ticket ack/triage for all roles (2026-12-23)

**Status:** done

### Ticket intake sheet fields (2026-12-23)

**Requirements covered:** PMS-TKT-013, PMS-TKT-014

**Shipped (summary):**

- Prisma enums `TicketAffectedAudience`, `TicketAffectedReach`, `TicketAffectedEmotion` + intake columns on `Ticket`
- Create form and acknowledging edit UI; read-only intake on ticket detail
- `listActiveUsersForTicket` for Request by / Record by pickers
- Triage copies screenshot/wireframe/video URLs into backlog `mediaUrls`

**Schema / migration:** `20261223310000_ticket_intake_fields`

**Tests run:**

- `npm test` — pass

---

**Requirements covered:** PMS-TKT-001, PMS-TKT-004, PMS-TKT-012 (revised)

**Shipped (summary):**

- `canAcknowledgeTicket` / `canRequestTicketInfo` / `canTriageTicket` → any authenticated role; `canCreateTicket` simplified to `return true`
- Docs + MCP tool descriptions aligned; MANAGEMENT users get acknowledge/triage UI and APIs

**Schema / migration:** no

**Tests run:**

- `npm test` — pass

---

### Phase 9 — Workspace seam, MCP, cleanup (2026-12-23)

**Status:** done
**Agent / session:** Phase 9 cleanup

**Requirements covered:** PMS-WS-003, PMS-ADM-004–005, PMS-NFR-001–005, PMS-BRD-004

**Shipped (summary):**

- `workspaceProjectWhere` / `issueInWorkspaceWhere` / `testCaseInWorkspaceWhere`; Issue, dashboard, and test-case queries join through `project.workspaceId`
- MCP: tickets, backlog items, tasks, pull, task status, chat on issue/backlog/task; `create_issue` shims to `create_ticket`; `update_issue_status` shims to backlog item status
- `/issues` → `/backlog`, `/issues/new` → `/tickets/new`, `/issues/[id]` → `/backlog/[id]`; Issues nav item removed
- Issue POST/PATCH/DELETE/status return **410**; GET list/detail remain read shims
- Chat on backlog item and task threads (`Message.backlogItemId` / `taskId`); migrated BUG threads still show legacy issue messages
- i18n en+th for backlog/task chat; `issue-search-select.tsx` setState-in-effect lint fixed
- `docs/pms/BUILD_COMPLETE.md`

**Schema / migration:** yes — `20261223260000_pms_phase9_chat_threads`; `PRISMA_CLIENT_REV` → 18

**Tests run:**

- `npx tsc --noEmit` — pass
- `npm test` — pass (210 unit + 3 component)
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — pass (0 errors); remaining warnings are unused `_role` params and `test-case-search-select` hook deps (pre-existing)

**New / notable tests:**

- `src/lib/issue-writes.test.ts` — 410 deprecation message
- `src/lib/chat-thread.test.ts` — thread where/create/legacy union, notification hrefs
- `src/lib/workspace.test.ts` — workspace query filters

**Deviations from plan:**

- Issue model not dropped (read-only + chat/test-case FKs). HTTP writes 410; MCP write tools shim to Ticket / BacklogItem
- Calendar / Gantt / people stay on the unused Issue UI after the `/issues` redirect

**Known gaps / follow-ups:**

- PMS-RPT-005 ticket intake metrics (Should)
- PMS-QA-007 `require_media_url` on incident tickets / backlog BUG create
- Calendar / Gantt / people for tasks (`PMS-BRD-002`)
- Admin wipe `everything` still Issue-centric
- Dashboard status totals still come from Issue rows (workspace-scoped)

### Phase 8 — Effort and reports (2026-12-23)

**Status:** done
**Agent / session:** Phase 8 effort and reports

**Requirements covered:** PMS-EFF-001–005, PMS-RPT-001–004, PMS-QA-006 (Should)

**Shipped (summary):**

- `effort-aggregates.ts`: ack/dev/QA events from tickets and tasks (minutes internally, hours to one decimal); filter by project, sprint, release, role, date range
- `sprint-report-stats.ts`: PBI committed/done/remaining points and calendar-day burndown (ideal vs actual)
- Service `effort-reports.ts` loads workspace-scoped rows and selector options
- `/progress` (PM/ADMIN): project, sprint, release selectors; effort tables by stage and role; sprint report when a sprint is selected
- Sprint detail: committed/done/remaining + burndown table
- Developer dashboard: active sprint tasks for DEVELOPER/ADMIN
- `/report` (QA): task-level QA effort totals and per-task list
- i18n en+th for new strings

**Schema / migration:** no

**Tests run:**

- `npx tsc --noEmit` — pass
- `npm test` — pass (198 unit + 3 component)
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 8 files clean

**New / notable tests:**

- `src/lib/effort-aggregates.test.ts` — fixture tickets/tasks; stage/role/project/sprint/release/date aggregates; QA task effort
- `src/lib/sprint-report-stats.test.ts` — PBI points only, completion-day remaining, ideal line to zero

**Deviations from plan:**

- Sprint report is a panel on sprint detail and on `/progress` (when a sprint is selected), not a separate report route
- Burndown is a table with remaining bars (DESIGN.md: no decorative charts)
- Progress effort filters are project/sprint/release; date-range logic lives in the aggregator (sprint is the time box). Ticket intake metrics (PMS-RPT-005 Should) not built

**Known gaps / follow-ups:**

- PMS-RPT-005 ticket intake metrics (Should, post core)
- PMS-QA-007 `require_media_url` on incident tickets / backlog BUG create
- Calendar / Gantt / people task views (PMS-BRD-002 remainder)
- Phase 9 workspace seam, MCP, `/issues` shim

### Phase 7 — Releases and traceability (2026-12-23)

**Status:** done
**Agent / session:** Phase 7 releases

**Requirements covered:** PMS-REL-001–004

**Shipped (summary):**

- `Release` model (`projectId`, name, `releaseDate`, `ReleaseStatus` PLANNED/SHIPPED/CANCELLED); `Task.releaseId`; `BacklogItem.releaseId` FK
- `release-rules.ts`: PM/ADMIN gate, DONE-only tasks, PBI needs QA pass (DONE task), BUG may use RESOLVED, sprint + release traceability
- Permissions: `canViewReleases` (all), `canManageReleases` (PM/ADMIN)
- APIs: `GET/POST /api/projects/[id]/releases`, `GET/PATCH /api/releases/[id]`, `POST /api/releases/[id]/assign` (stamps task + backlog item)
- UI: `/releases` → default project list, `/projects/[id]/releases`, `/releases/[id]` with PM assign of completed work; Work nav Releases; task detail shows release; i18n en+th

**Schema / migration:** yes — `20261223240000_pms_phase7_releases`; `PRISMA_CLIENT_REV` → 17

**Tests run:**

- `npm test` — pass (178 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 7 files clean (`_role` unused warning on `canViewReleases`, same pattern as `canViewSprints`)

**New / notable tests:**

- `src/lib/release-rules.test.ts` — assignment validation, permissions, sprint+release traceability, PBI QA-pass gate
- `src/lib/status-marks.test.ts` — release chip colors

**Deviations from plan:**

- Plan exit mentioned reports filtered by sprint + release; that belongs to Phase 8 (PMS-RPT) and was not built
- Assignment is a PM/ADMIN action on already-DONE work (not auto-stamped on QA pass)

**Known gaps / follow-ups:**

- Effort aggregates and sprint/release report filters (Phase 8)
- PMS-QA-007 `require_media_url` on incident tickets / backlog BUG create
- Calendar / Gantt / people task views (PMS-BRD-002 remainder)

### Phase 6 — QA loop and test cases (2026-12-23)

**Status:** done
**Agent / session:** Phase 6 QA loop

**Requirements covered:** PMS-QA-001–005 (006 report aggregates deferred, 007 media-on-BUG remains Issue-create only)

**Shipped (summary):**

- `qa-loop.ts`: handoff IN_PROGRESS → IN_QA; pass IN_QA → DONE with `completedAt`; fail IN_QA → FAILED_QA; same-row FAILED_QA → IN_PROGRESS re-pull (Phase 5)
- Permissions: `canHandoffToQa` (owner developer / ADMIN), `canTestTask` (QA / ADMIN)
- APIs: `POST /api/tasks/[id]/qa-handoff`, `POST /api/tasks/[id]/qa-result` (required QA effort hours); fail/pass notify owner (`TASK_QA_FAILED` / `TASK_QA_PASSED`, `Notification.taskId`)
- TestCase optional `taskId` / `backlogItemId` (legacy `issueId` kept); list/create/update accept both; backfill from Issue → BUG
- UI: `/tasks/[id]` QA panel (handoff, pass/fail, re-pull, link/create test cases); board cards link to task detail; i18n en+th

**Schema / migration:** yes — `20261223220000_pms_phase6_qa_loop`; `PRISMA_CLIENT_REV` → 16

**Tests run:**

- `npm test` — pass (155 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 6 files clean

**New / notable tests:**

- `src/lib/qa-loop.test.ts` — handoff/result permissions and hops, fail → IN_PROGRESS re-pull, test-case work links
- Existing `src/lib/status-marks.test.ts` test-case table still passes

**Deviations from plan:**

- Fail records `FAILED_QA`; returning to `IN_PROGRESS` is the existing same-row re-pull (not an automatic status hop in qa-result)
- QA report task-level effort aggregates (PMS-QA-006 Should) left for Phase 8

**Known gaps / follow-ups:**

- Releases (Phase 7)
- PMS-QA-007 `require_media_url` on incident tickets / backlog BUG create
- PMS-QA-006 `/report` task QA effort aggregates
- Calendar / Gantt / people task views (PMS-BRD-002 remainder)

### Phase 5 — Pull-to-task and board (2026-12-23)

**Status:** done
**Agent / session:** Phase 5 pull-to-task

**Requirements covered:** PMS-TSK-001–007 (004 notify deferred), PMS-BRD-001, PMS-BRD-003, PMS-EFF-003 (task effort columns)

**Shipped (summary):**

- `Task` model + `TaskStatus` (`TODO`, `IN_PROGRESS`, `IN_QA`, `FAILED_QA`, `DONE`, `CANCELLED`); one active task per backlog item (partial unique index)
- `pull-task.ts`: pull requires DEVELOPER/ADMIN + active sprint membership; FAILED_QA re-pull reopens the same row; DONE records `completedAt`
- Permissions: `canPullBacklogItem` (DEVELOPER/ADMIN), `canUpdateTask` (ADMIN or owning developer)
- APIs: `POST /api/backlog-items/[id]/pull`, `GET /api/tasks`, `GET/PATCH /api/tasks/[id]`, `POST /api/tasks/[id]/status`
- UI: `/board` → default project, `/projects/[id]/board` (`tasks-board-view`) with task-status columns and drag → status API; unpulled sprint items with Pull; sprint detail Pull / Re-pull; Work nav Board; i18n en+th

**Schema / migration:** yes — `20261223200000_pms_phase5_tasks` (`Task` + `TaskStatus`); `PRISMA_CLIENT_REV` → 14

**Tests run:**

- `npm test` — pass (136 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 5 files clean (`_role` unused warning on `canViewTasks`, same pattern as `canViewSprints`)

**New / notable tests:**

- `src/lib/pull-task.test.ts` — pull gates, active sprint, one active task, FAILED_QA reopen, status hops, board columns are task statuses only
- `src/lib/status-marks.test.ts` — task chip colors

**Deviations from plan:**

- Unpulled sprint items sit in a list above the board (not a status column) so board columns stay task statuses only.
- Owner developers cannot move to `DONE` / `FAILED_QA` via the status API (QA pass/fail is Phase 6); ADMIN still can.
- Calendar / Gantt / people task views (PMS-BRD-002 remainder) not built; board + kind/sprint filters only.

**Known gaps / follow-ups:**

- QA handoff / qa-result + fail notify (Phase 6)
- List / calendar / Gantt / people filters for tasks (PMS-BRD-002)
- Task detail page (PATCH API exists; board + sprint pull are the v1 surfaces)
- Issue update/status shims still do not sync BacklogItem (Phase 1 follow-up)

### Phase 4 — Sprints (2026-12-23)

**Status:** done
**Agent / session:** Phase 4 sprints

**Requirements covered:** PMS-SPR-001–006

**Shipped (summary):**

- `sprint-schedule.ts`: next Tuesday start (Asia/Bangkok, inclusive of today if Tuesday) and +14 day end; default name `Sprint YYYY-MM-DD`
- `sprint-rules.ts`: PLANNED → ACTIVE/CLOSED, ACTIVE → CLOSED; one active sprint per project; close unfinished → master backlog or a PLANNED sprint; RESOLVED items get `sprintCompletedId`
- Permissions: `canPlanSprint` (PM/ADMIN), `canViewSprints` (all roles)
- APIs: `GET/POST /api/projects/[id]/sprints`, `GET/PATCH /api/sprints/[id]`, `POST …/start`, `POST …/close`, `POST/DELETE …/items`; PATCH backlog item `sprintId`
- UI `/sprints` → default project list, `/projects/[id]/sprints`, `/sprints/[id]` with PM add/remove and drag-from-backlog; Work nav Sprints; i18n en+th
- DB unique partial index `Sprint_projectId_one_active`

**Schema / migration:** yes — `20261223180000_pms_phase4_sprints` (`Sprint` + `SprintState`, FKs from `BacklogItem.sprintId` / `sprintCompletedId`); `PRISMA_CLIENT_REV` → 13

**Tests run:**

- `npm test` — pass (112 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 4 files clean (`_role` unused warning on `canViewSprints`, same pattern as `canViewBacklog`)

**New / notable tests:**

- `src/lib/sprint-schedule.test.ts` — Tuesday start, Bangkok midnight, +14d end
- `src/lib/sprint-rules.test.ts` — states, single-active, close unfinished, PM/ADMIN gate
- `src/lib/status-marks.test.ts` — sprint chip colors

**Deviations from plan:**

- Close is allowed from PLANNED as well as ACTIVE (cancel unused sprint) with the same unfinished-item handling.
- Assignment is add/remove buttons plus HTML5 drag between master backlog and sprint columns (not a separate board).

**Known gaps / follow-ups:**

- No pull-to-task or sprint board (Phase 5)
- Sprint create uses the Tuesday+14d helper by default; custom dates are optional on create/update of PLANNED sprints
- Issue update/status shims still do not sync BacklogItem (Phase 1 follow-up)

### Phase 3 — Master backlog and PBI enrichment (2026-12-23)

**Status:** done
**Agent / session:** Phase 3 backlog

**Requirements covered:** PMS-BL-001–009 (010–011 already in Phase 1), PMS-EPC-001–002

**Shipped (summary):**

- Rank/reorder helpers: dense 1..n ranks, relative before/after moves, Fibonacci story points, master-backlog = `sprintId` null
- Permissions: PM/ADMIN edit PBI, reorder, manage epics; QA/DEV/PM/ADMIN edit BUG fields; MANAGEMENT view-only
- APIs: `GET/POST /api/projects/[id]/backlog`, `GET/PATCH /api/backlog-items/[id]`, `GET/POST /api/projects/[id]/epics`, `PATCH /api/epics/[id]`
- `ActivityLog` actions `backlog_item.create|update|reorder` with `targetType` `backlog_item` on PATCH; epic create/update
- UI `/backlog` → default project list, `/projects/[id]/backlog` (PBI/BUG filters, PM reorder + add epic), `/backlog/[id]` detail with PM PBI editor, BUG fields, audit log
- Work nav Backlog; ticket detail links to the backlog item; i18n en+th

**Schema / migration:** yes — `20261223160000_pms_phase3_epics` (`Epic` + `EpicStatus`, `BacklogItem.epicId` FK); `PRISMA_CLIENT_REV` → 12

**Tests run:**

- `npm test` — pass (89 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 3 files clean (warnings only on unused `_role` params, same as `canViewTestCases`)

**New / notable tests:**

- `src/lib/backlog-rank.test.ts` — story points, master-backlog membership, rank order, move front/between/end, no-op, patches, PM/ADMIN gates

**Deviations from plan:**

- Added `PATCH /api/epics/[id]` so PM/ADMIN can rename/close epics (plan listed GET/POST only; PMS-EPC-002 is “manage”).
- Convenience `/backlog` redirects to the default project; detail lives at `/backlog/[id]` (plan named `/projects/[id]/backlog` for the list).

**Known gaps / follow-ups:**

- No sprint assignment UI (Phase 4)
- Direct “create PBI on backlog” form omitted; items still come from ticket triage (POST API exists for PM/ADMIN)
- Issue update/status shims still do not sync BacklogItem (Phase 1 follow-up)

### Phase 2 — Ticket intake and acknowledgement (2026-12-23)

**Status:** done
**Agent / session:** Phase 2 tickets

**Requirements covered:** PMS-TKT-001–012, PMS-EFF-001 (ack effort), PMS-ADM-003 (ticket notification types)

**Shipped (summary):**

- `src/lib/ticket-workflow.ts` state machine: OPEN ↔ NEEDS_INFO → ACKNOWLEDGED → TRIAGED / SENT_TO_BACKLOG, plus CANCELLED; effort hours ↔ minutes
- Permissions: `canCreateTicket` (all roles), `canAcknowledgeTicket` / `canTriageTicket` / `canRequestTicketInfo` (QA, PM, DEVELOPER, ADMIN), `canRespondToTicketInfo` (opener), `canCancelTicket`
- APIs: `GET/POST /api/tickets`, `GET/PATCH /api/tickets/[id]`, `POST request-info`, `acknowledge`, `triage` (creates PBI or BUG `BacklogItem`)
- UI `/tickets`, `/tickets/new`, `/tickets/[id]`; Work nav Tickets; MANAGEMENT home is `/tickets`
- Notification types `TICKET_NEEDS_INFO`, `TICKET_ACKNOWLEDGED`, `TICKET_TRIAGED` with `ticketId` deep links; i18n en+th

**Schema / migration:** yes — `20261223140000_pms_phase2_ticket_notifications` (notification enum + `Notification.ticketId` + `Ticket.infoRequestNote`); `PRISMA_CLIENT_REV` → 11

**Tests run:**

- `npm test` — pass (69 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate deploy` — applied on local `localhost:5433`
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 2 files clean

**New / notable tests:**

- `src/lib/ticket-workflow.test.ts` — all status hops, illegal hops, effort conversion, MANAGEMENT cannot ack/triage
- `src/lib/status-marks.test.ts` — ticket status colors

**Deviations from plan:**

- Added `Ticket.infoRequestNote` so the opener sees the latest info request on the ticket detail (plan listed notification types only).
- Triage may jump `ACKNOWLEDGED` → `SENT_TO_BACKLOG` in one POST; `TRIAGED` remains a valid intermediate hop.

**Known gaps / follow-ups:**

- No sprint/backlog UI (Phase 3); triage only creates the `BacklogItem` and shows its code
- Ticket list is intake-only (no board/calendar)
- Issue update/status shims still do not sync BacklogItem (Phase 1 follow-up)

### Phase 1 — Foundation schema and severity (2026-12-23)

**Status:** done
**Agent / session:** Phase 1 schema owner

**Requirements covered:** PMS-WS-001–005, PMS-PRJ-001–004, PMS-BL-010–011, PMS-ADM-001

**Shipped (summary):**

- `Workspace` + `Project` (seeded `ws_default` / `prj_default` key `DEFAULT`)
- `BacklogItem` (PBI \| BUG) and `Ticket` tables; effort fields are integer minutes
- Role `MANAGEMENT`; admin create/edit form and validators include it
- `WorkSeverity`: COSMETIC, LOW, MEDIUM, HIGH, BLOCKER with MINOR→LOW, MAJOR→MEDIUM
- Data migration: every `Issue` → `BacklogItem` kind BUG (same `code`/`seq`) plus synthetic `SENT_TO_BACKLOG` ticket
- `getCurrentWorkspace()` / `getDefaultProject()`; `src/lib/services/projects.ts` (list/create/archive, no HTTP yet)
- Legacy codes resolve via `resolveBacklogItemId` and `resolveIssueId` BacklogItem fallback; Issue create dual-writes a BUG row

**Schema / migration:** yes — `20261223120000_pms_phase1_foundation`; `PRISMA_CLIENT_REV` → 10

**Tests run:**

- `npm test` — pass (53 unit + 3 component)
- `npx tsc --noEmit` — pass
- `npx prisma migrate dev` — already in sync (local DB `localhost:5433`)
- `npm run lint` — 1 pre-existing error in `issue-search-select.tsx` (unchanged); Phase 1 files clean

**New / notable tests:**

- `src/lib/severity-migration.test.ts` — enum map + BUG copy helper
- `src/lib/workspace.test.ts` — single workspace resolution and display name
- `src/lib/issue-code.test.ts` — `normalizeIssueLookupValue`

**Deviations from plan:**

- Applied migration with `prisma migrate deploy` after `migrate diff` (then confirmed `migrate dev` in sync). Local `_prisma_migrations` checksum for `20261030150000_test_case_feature_page` was repaired so `migrate dev` would not demand `migrate reset`.
- Dual-write BacklogItem on Issue create so new shim writes stay canonical; no ticket HTTP/UI (Phase 2).

**Known gaps / follow-ups:**

- Ticket APIs and UI are Phase 2
- Issue update/status shims do not yet sync BacklogItem fields
- Admin wipe `everything` still deletes Issue rows only (BacklogItem/Ticket remain)
- Local sample issues had null severity, so migrated BUG severity is null until triaged

<!-- Example (delete when real entries exist):

### Phase 1 — Foundation schema (2026-03-26)

**Status:** done

**Requirements covered:** PMS-WS-001–005, PMS-PRJ-001–005, PMS-BL-010–011, PMS-ADM-001

**Shipped (summary):**
- Workspace, Project, BacklogItem; Issue → BUG migration; MANAGEMENT role

**Schema / migration:** yes — `20260326120000_pms_phase1`

**Tests run:**
- `npm test` — pass
- `npm run lint` — pass

**New / notable tests:**
- `src/lib/severity-migration.test.ts`
- `src/lib/workspace.test.ts`

**Deviations from plan:** none

**Known gaps / follow-ups:**
- Ticket APIs deferred to Phase 2

-->
