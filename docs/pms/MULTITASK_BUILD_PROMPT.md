# Multitask build prompt — Full PMS (local tests only)

Copy the **Master prompt** below into Cursor Multitask mode (or use it as the parent task). Run **one phase at a time**; do not start phase N+1 until phase N exit criteria pass.

**Source of truth:** [PRODUCT.md](./PRODUCT.md), [REQUIREMENTS.md](./REQUIREMENTS.md), [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md). **Build log:** [BUILD_LOG.md](./BUILD_LOG.md).

---

## Locked decisions (do not re-debate)

1. **`BacklogItem` is canonical** for PBI/BUG after Phase 1. Legacy `Issue` is migrated to `BacklogItem` kind `BUG`; new writes go to `BacklogItem` / `Ticket` / `Task`. Keep read-only or shim APIs only where needed until Phase 9.
2. **Effort:** store **minutes** as integers in DB; UI may show hours (one decimal).
3. **One active task per backlog item** in v1 (re-pull after QA fail reopens same task or creates new per `FAILED_QA` → `IN_PROGRESS` on same row).
4. **Board shows Tasks only**; BUG QA verification stays on backlog item detail (existing-style statuses for incidents).
5. **Sprint default:** next **Tuesday** start, **14** days end (`Asia/Bangkok` calendar helpers like existing `bangkok-calendar.ts`).
6. **Roles:** add `MANAGEMENT`; any authenticated user may open tickets, acknowledge, request info, and triage to backlog.
7. **Severity:** `COSMETIC`, `LOW`, `MEDIUM`, `HIGH`, `BLOCKER` — migrate `MINOR`→`LOW`, `MAJOR`→`MEDIUM`.
8. **No UAT.** Validation = automated tests + optional `npm run dev` smoke by agent; user does not run a spreadsheet.

---

## Master prompt (paste this)

```text
You are building the full PMS (ticket-to-release) for the qa-issue-opener repo. Read and follow:

- docs/pms/PRODUCT.md
- docs/pms/REQUIREMENTS.md (all PMS-* IDs)
- docs/pms/IMPLEMENTATION_PLAN.md (Phases 1–9)
- AGENTS.md, .cursor/rules/developer-safe.mdc, DESIGN.md
- node_modules/next/dist/docs/ before changing Next.js APIs

## Multitask orchestration rules

1. STRICT SEQUENCING: Complete Phase 1, then 2, … through 9. Never start a later phase while an earlier phase’s exit criteria fail. One phase = one coordinated deliverable on the working tree.

2. SCHEMA OWNER: Exactly one subtask/agent (or the lead task) owns ALL changes to prisma/schema.prisma, prisma/migrations/*, prisma/seed.ts, and src/lib/db.ts (PRISMA_CLIENT_REV). No other subtask may edit those files. Schema owner runs npm run db:generate after schema changes and fixes migration conflicts.

3. TESTS PER PHASE (mandatory before phase complete):
   - Add or extend src/lib/**/*.test.ts FIRST for pure logic introduced in that phase.
   - Run npm test and fix all failures.
   - Run npm run lint if more than ~5 files touched.
   - Add Vitest tests only where UI logic is non-trivial; not required for every page.
   - Document in a short docs/pms/BUILD_LOG.md entry: phase number, date, tests run, requirement IDs covered.

4. NO UAT: Do not ask the human to manually test checklists. Prove behavior with unit tests (state machines, permissions, sprint rules, validators). Integration-style tests may use Node test runner with mocked Prisma only if already patterned in repo; do not add Playwright unless already present.

5. PARALLELISM: Inside a phase, parallel subtasks MAY split API vs UI vs i18n ONLY if they do not touch schema and merge on the same branch without conflict. Never parallelize across phases.

6. SAFETY: Local DB only (localhost:5433). No git commit/push unless the user explicitly asks. No migrate reset, no auth bypass, no relaxing permissions.ts to make tests pass.

7. i18n: Every new user-visible string in en.ts AND th.ts.

8. Phase gate file: Maintain docs/pms/PHASE_STATUS.md with table Phase | Status (pending/in_progress/done) | Last test run | Notes. Update after each phase.

## Phase sub-prompts

Delegate to subtasks using the phase blocks in docs/pms/MULTITASK_BUILD_PROMPT.md (sections “Phase 1” through “Phase 9”).

When all 9 phases are done and npm test + npm run lint pass on main working tree, write docs/pms/BUILD_COMPLETE.md summarizing what shipped and known limitations.

Begin with Phase 1. Schema owner edits schema; others wait.
```

---

## Phase 1 — Foundation (schema owner only for Prisma)

**Sub-prompt:**

```text
Phase 1 only. REQUIREMENTS: PMS-WS-*, PMS-PRJ-*, PMS-BL-010, PMS-BL-011, PMS-ADM-001.

Schema owner: Add Workspace, Project, BacklogItem (kind PBI|BUG), Ticket tables; Role MANAGEMENT; WorkSeverity enum; migrate data from Issue to BacklogItem BUG; seed workspace + default project; bump PRISMA_CLIENT_REV.

Others: src/lib/workspace.ts, src/lib/severity.ts + severity-migration.test.ts, workspace.test.ts, minimal projects service, admin user form includes MANAGEMENT.

Exit: npm run db:migrate works locally; npm test green; legacy issue codes resolve via BacklogItem detail or compatibility read path.

Do NOT implement ticket UI or APIs yet.
```

---

## Phase 2 — Tickets

**Sub-prompt:**

```text
Phase 2 only. REQUIREMENTS: PMS-TKT-*.

Implement ticket-workflow.ts + tests, permissions, API routes under /api/tickets, notifications types, UI /tickets, app-shell nav, i18n.

Exit: Unit tests cover all ticket status transitions; npm test green. No sprint/backlog UI beyond triage creating BacklogItem.
```

---

## Phase 3 — Master backlog

**Sub-prompt:**

```text
Phase 3 only. REQUIREMENTS: PMS-BL-*, PMS-EPC-* (should).

API backlog-items, projects/[id]/backlog, epics; activity log target backlog_item; UI backlog list and detail; PBI fields editor for PM.

Exit: npm test for rank/reorder helpers; audit log on PATCH backlog item.
```

---

## Phase 4 — Sprints

**Sub-prompt:**

```text
Phase 4 only. REQUIREMENTS: PMS-SPR-*.

sprint-schedule.ts + sprint-rules.ts + tests; sprint APIs; UI sprint list/detail; PM assign backlog items to sprint; one active sprint per project.

Exit: Tests prove Tuesday+14d helper and single-active-sprint rule.
```

---

## Phase 5 — Pull-to-task and board

**Sub-prompt:**

```text
Phase 5 only. REQUIREMENTS: PMS-TSK-*, PMS-BRD-*.

Task model if not in Phase 1; pull API; task status API; tasks-board-view; permissions canPullBacklogItem.

Exit: pull-task rules tested; board uses task statuses only.
```

---

## Phase 6 — QA loop

**Sub-prompt:**

```text
Phase 6 only. REQUIREMENTS: PMS-QA-*.

qa-handoff, qa-result endpoints; TestCase taskId/backlogItemId; task detail QA panel; fail returns to IN_PROGRESS.

Exit: qa-result transition tests; existing test-case tests still pass.
```

---

## Phase 7 — Releases

**Sub-prompt:**

```text
Phase 7 only. REQUIREMENTS: PMS-REL-*.

Release model/API; assign release on DONE; UI release list.

Exit: Unit test for release assignment validation.
```

---

## Phase 8 — Effort and reports

**Sub-prompt:**

```text
Phase 8 only. REQUIREMENTS: PMS-EFF-*, PMS-RPT-*.

effort-aggregates.ts, sprint-report-stats.ts + tests; extend progress page and sprint report.

Exit: aggregation tests with fixture data.
```

---

## Phase 9 — Cleanup

**Sub-prompt:**

```text
Phase 9 only. REQUIREMENTS: PMS-WS-003, PMS-ADM-004–005, PMS-NFR-*.

workspaceId scoping in services; MCP route update; /issues redirect or shim to backlog; deprecate Issue writes; full i18n pass; npm run lint.

Exit: npm test + npm run lint green; BUILD_COMPLETE.md written.
```

---

## Suggested Multitask split (per phase)

| Role                    | Responsibility                                                      |
| ----------------------- | ------------------------------------------------------------------- |
| **Lead / schema owner** | Phase 1 schema; resolves merge conflicts; runs db:migrate           |
| **Backend**             | lib + API routes for current phase                                  |
| **Frontend**            | features/\* + app routes + i18n for current phase                   |
| **QA automation**       | Writes tests first for current phase logic (can be same as backend) |

Only **one phase** active on the tree at a time.

---

## What “done” means without UAT

- All phase exit criteria in IMPLEMENTATION_PLAN.md satisfied.
- `npm test` exit 0.
- `npm run lint` exit 0 when touching many files.
- `docs/pms/PHASE_STATUS.md` shows phases 1–9 done.
- No permission bypass; `requireSession` / `requireRole` on new APIs.

Expect **residual risk**: visual bugs, Thai copy errors, and edge cases only caught in production unless you add fixture/E2E tests later.
