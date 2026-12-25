# PMS build complete

Ticket-to-release workflow is implemented on this tree (Phases 1–9). Product: [PRODUCT.md](./PRODUCT.md). Requirements: [REQUIREMENTS.md](./REQUIREMENTS.md). Plan: [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md). Log: [BUILD_LOG.md](./BUILD_LOG.md). Status: [PHASE_STATUS.md](./PHASE_STATUS.md).

**Last verification (2026-12-23):** `npm test` pass (227 unit + 3 component). `npm run lint` pass (0 errors; existing unused-`_role` / test-case-search-select warnings). `tsc --noEmit` pass. Local Postgres `localhost:5433`.

---

## What shipped

### Intake → backlog

- Role `MANAGEMENT`; any authenticated user opens **tickets**.
- Acknowledge (effort hours), request info, triage to **PBI** (request) or **BUG** (incident) with `WorkSeverity`.
- Master **backlog** per project: rank, epics, PBI fields, BUG incident fields, audit log.

### Sprint → task → QA → release

- Sprints: Tuesday start, 14 days, one **ACTIVE** per project; close unfinished to master backlog or a planned sprint.
- Developers **pull** active-sprint items into **tasks** (one active task per item; FAILED_QA re-pulls the same row).
- Board columns are **task** statuses only. Drag calls the task status API.
- QA handoff / pass / fail with required QA effort; fail notifies the owner; test cases link to `taskId` and `backlogItemId`.
- **Releases**: PM/ADMIN assign DONE tasks / completed items; sprint + release traceability.
- **Effort reports** (`/progress`): aggregates by project, sprint, release, role, stage (ack / dev / QA). Sprint burndown (PBI points). QA `/report` includes task-level QA effort. Developer dashboard lists active sprint tasks.

### Workspace, MCP, cleanup (Phase 9)

- Queries for projects, tickets, backlog, sprints, tasks, releases, issues, and test cases **scope by current workspace** (`PMS-WS-003`). v1: single seeded workspace, no switcher.
- MCP tools for tickets, backlog items, tasks, and chat (plus effort hours on those payloads). Legacy `create_issue` / `update_issue_status` are shims (ticket create / backlog status).
- `/issues` → `/backlog`, `/issues/new` → `/tickets/new`, `/issues/[id]` → `/backlog/[id]` (`PMS-BRD-004`).
- Direct **Issue writes** return HTTP **410**; GET/list remain read shims. Chat remains on backlog items and tasks (`PMS-ADM-005`); migrated BUG threads still show legacy issue messages.
- Thai + English copy for ticket/backlog/task/sprint/release/report UI (`PMS-NFR-003`).
- `issue-search-select.tsx` lint (setState in effect) fixed.

Canonical writes: **Ticket**, **BacklogItem**, **Task**, **Release**. Legacy `Issue` is read-only after cutover.

---

## Known limitations

| Area | Notes |
| ---- | ----- |
| Calendar / Gantt / people | Still Issue-shaped (`PMS-BRD-002` remainder). `/issues` redirects to backlog, so those views are not in nav. |
| Ticket intake metrics | `PMS-RPT-005` (Should) open/ageing/time-to-ack not built. |
| Media on incidents | `PMS-QA-007` `require_media_url` still applies to the old Issue create path, not ticket / backlog BUG create. |
| Multi-workspace | Schema has `Workspace`; v1 has one seeded row and no switcher (`PMS-WS-005`). Unlinked test cases are treated as visible in that workspace. |
| Issue table | Kept for history, messages, and test-case FKs. Not removed. |
| Visual / Thai copy | Residual risk without fixture E2E (`MULTITASK_BUILD_PROMPT.md`). |

---

## How to run locally

```bash
docker compose up -d
npx prisma migrate deploy
npm test
npm run lint
npm run dev
```

Do not point `DATABASE_URL` at production unless you intend to.
