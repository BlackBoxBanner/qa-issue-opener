# Functional requirements — Full PMS (ticket to release)

Requirements use stable IDs (`PMS-*`) for traceability in implementation, tests, and issues. **Must** = required for v1 unless marked **Should** or **Could**.

**References:** [PRODUCT.md](./PRODUCT.md), [prisma/schema.prisma](../../prisma/schema.prisma), [src/lib/permissions.ts](../../src/lib/permissions.ts).

---

## Feature summary

| Area                | Features                                                       |
| ------------------- | -------------------------------------------------------------- |
| Ticket              | Intake, info request, acknowledgement, triage, link to backlog |
| Backlog             | PBI, BUG, master backlog rank, functional requirements, audit  |
| Sprint              | Two-week Tuesday start, PM selection, one active per project   |
| Task                | Pull creates task, dev/QA status loop, effort                  |
| QA                  | Test cases, write & execute after dev, fail → developer        |
| Effort              | Acknowledgement, estimate, developer, QA                       |
| Release             | Release date, sprint completed, traceability                   |
| Workspace / project | Single workspace, projects, optional epics                     |
| Views               | List, board, calendar, Gantt, people                           |
| Reports             | QA, dev dashboard, PM progress, sprint, effort                 |
| Admin               | Users incl. MANAGEMENT, settings, MCP, API keys                |

---

## PMS-TKT — Tickets (intake)

| ID          | Requirement                                                                                                                                                                                                                                                                                                                                 | Priority |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-TKT-001 | Any authenticated user **must** be able to create a ticket with a title and detailed description of desired outcome or fault.                                                                                                                                                                                                               | Must     |
| PMS-TKT-002 | Role `MANAGEMENT` **must** exist; management users **must** see and follow tickets they opened (filter “my tickets”).                                                                                                                                                                                                                       | Must     |
| PMS-TKT-003 | Ticket status **must** include at least: `OPEN`, `NEEDS_INFO`, `ACKNOWLEDGING`, `ACKNOWLEDGED`, `TRIAGED`, `SENT_TO_BACKLOG`, `CANCELLED`.                                                                                                                                                                                                  | Must     |
| PMS-TKT-004 | Any authenticated user **must** be able to set status `NEEDS_INFO` with a message to the opener; opener **must** be notified in-app.                                                                                                                                                                                                        | Must     |
| PMS-TKT-005 | A ticket **must not** count as acknowledged until acknowledger sets `ACKNOWLEDGED` after confirming information is sufficient.                                                                                                                                                                                                              | Must     |
| PMS-TKT-006 | On acknowledgement the system **must** record: acknowledger user id, completion date and time, and **acknowledgement effort** as elapsed wall-clock time from start acknowledging to mark acknowledged (stored as minutes; UI may show hours).                                                                                              | Must     |
| PMS-TKT-007 | After acknowledgement, acknowledger **must** classify **ticket type** for triage: `INCIDENT` or `REQUEST`.                                                                                                                                                                                                                                  | Must     |
| PMS-TKT-008 | Acknowledger **must** assign **severity**: `COSMETIC`, `LOW`, `MEDIUM`, `HIGH`, `BLOCKER` before sending to backlog.                                                                                                                                                                                                                        | Must     |
| PMS-TKT-009 | Analysis step **must** allow recording problem area / module / feature (structured or free text).                                                                                                                                                                                                                                           | Must     |
| PMS-TKT-010 | Successful triage **must** create a **backlog item** (`PBI` for request, `BUG` for incident), link `ticketId`, set ticket `SENT_TO_BACKLOG`.                                                                                                                                                                                                | Must     |
| PMS-TKT-011 | Ticket **must** reference `projectId` (selected at create or default project).                                                                                                                                                                                                                                                              | Must     |
| PMS-TKT-012 | Any authenticated user **may** acknowledge a ticket and triage it to the master backlog (same permission set as create).                                                                                                                                                                                                                    | Must     |
| PMS-TKT-013 | Ticket create **must** capture sheet-style intake: Request by, Record by (active users), who is affected (enum + Other text), reach band, mood band, optional screenshot/wireframe/video URLs and note issues; acknowledger **may** edit intake while `ACKNOWLEDGING`; triage **must** copy URL fields to backlog `mediaUrls` when present. | Must     |
| PMS-TKT-014 | “My tickets” **must** include tickets where the user is `openedById` **or** `requestById`.                                                                                                                                                                                                                                                  | Must     |

---

## PMS-BL — Master backlog (PBI / BUG)

| ID         | Requirement                                                                                                                                                   | Priority |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-BL-001 | Backlog item kind **must** be `PBI` or `BUG`, derived from ticket type at triage.                                                                             | Must     |
| PMS-BL-002 | Every backlog item **must** belong to one `projectId` and optionally `epicId`.                                                                                | Must     |
| PMS-BL-003 | Master backlog **must** list items with `sprintId` null, ordered by `rank` per project.                                                                       | Must     |
| PMS-BL-004 | **PBI** **must** support: functional requirements (text), user story (text), story points (integer 1–55 or empty; Fibonacci presets 1,2,3,5,8,13,21,34,55), effort **estimate** (numeric).   | Must     |
| PMS-BL-005 | **PBI** enrichment (functional requirements, user story, points) **must** be editable by `PM` and `ADMIN`; acknowledger **may** set initial values at triage. | Must     |
| PMS-BL-006 | **BUG** **must** support incident fields: reproduction, expected/actual, media URLs, scope, severity, optional knowledge/findings text.                       | Must     |
| PMS-BL-007 | **BUG** **may** retain dev/QA verification statuses aligned with current issue workflow for production incidents.                                             | Must     |
| PMS-BL-008 | Every backlog item **must** maintain an **audit log** of actions (what, when, who); reuse or extend `ActivityLog` with `targetType` backlog item.             | Must     |
| PMS-BL-009 | `PM` and `ADMIN` **must** reorder master backlog (`rank`).                                                                                                    | Must     |
| PMS-BL-010 | Migration **must** map each legacy `Issue` to a `BUG` backlog item (and optional synthetic ticket marked triaged) under default project; **codes unchanged**. | Must     |
| PMS-BL-011 | Severity enum migration **must** map `MINOR`→`LOW`, `MAJOR`→`MEDIUM`; add `HIGH`; keep `COSMETIC`, `BLOCKER`.                                                 | Must     |

---

## PMS-SPR — Sprints

| ID          | Requirement                                                                                                                                                                                                                                                   | Priority |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-SPR-001 | Sprint **must** belong to one project; states `PLANNED`, `ACTIVE`, `CLOSED`.                                                                                                                                                                                  | Must     |
| PMS-SPR-002 | Default sprint length **must** be **14 days**; start **must** align to **Tuesday** and end on **Monday** when created via standard schedule helper. Projects **may** set a repeating cadence: start sprint number, a date range covering one or more sprints, and repeat interval. The range **must** snap to whole sprints of that interval, and every sprint in the range **must** be created. | Must     |
| PMS-SPR-003 | At most one `ACTIVE` sprint **per project** at any time.                                                                                                                                                                                                      | Must     |
| PMS-SPR-004 | `PM` and `ADMIN` **must** add/remove backlog items from a sprint (sets `sprintId`).                                                                                                                                                                           | Must     |
| PMS-SPR-005 | Closing a sprint **must** handle unfinished items per user choice: return to master backlog or move to a `PLANNED` sprint.                                                                                                                                    | Must     |
| PMS-SPR-006 | Backlog item **must** record **sprint completed** (sprint id or number) when done through a closed sprint.                                                                                                                                                    | Must     |

---

## PMS-TSK — Tasks (sprint execution)

| ID          | Requirement                                                                                                                                                                   | Priority |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-TSK-001 | **Task** **must** be created only when a `DEVELOPER` (or `ADMIN`) **pulls** a backlog item that is in the **active** sprint; not all sprint items require tasks until pulled. | Must     |
| PMS-TSK-002 | Task **must** reference `backlogItemId`, `sprintId`, `projectId`, owner (developer), description, start/end dates, status.                                                    | Must     |
| PMS-TSK-003 | Task status **must** support at minimum: `TODO`, `IN_PROGRESS`, `IN_QA`, `FAILED_QA`, `DONE`, `CANCELLED`.                                                                    | Must     |
| PMS-TSK-004 | Failed QA **must** set task to `FAILED_QA` / return to `IN_PROGRESS` and notify assignee.                                                                                     | Must     |
| PMS-TSK-005 | Task **must** record **completion date** when reaching `DONE`.                                                                                                                | Must     |
| PMS-TSK-006 | Multiple tasks per backlog item **should** be allowed if developer pulls again after fail (or reopen); v1 **may** use one active task per item.                               | Should   |
| PMS-TSK-007 | Task audit log **must** record status and effort changes.                                                                                                                     | Must     |

---

## PMS-QA — Quality assurance

| ID         | Requirement                                                                                                    | Priority |
| ---------- | -------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-QA-001 | Test case CRUD, CSV import, suite ordering **must** remain.                                                    | Must     |
| PMS-QA-002 | QA **must** write and/or link test cases for work under test after development handoff.                        | Must     |
| PMS-QA-003 | Test cases **must** link to `BUG` backlog item and/or `Task` (extend schema beyond `issueId` only).            | Must     |
| PMS-QA-004 | QA pass on a task **must** be required before backlog item / task is considered release-complete for requests. | Must     |
| PMS-QA-005 | QA fail **must** return task to developer (PMS-TSK-004).                                                       | Must     |
| PMS-QA-006 | QA report (`/report`) **must** remain; **should** include task-level QA effort aggregates.                     | Should   |
| PMS-QA-007 | Workspace settings `require_media_url` **must** apply when creating incident tickets/backlog BUGs.             | Must     |

---

## PMS-EFF — Effort tracking

| ID          | Requirement                                                                                                                                    | Priority |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-EFF-001 | Ticket acknowledgement **must** store acknowledgement effort (PMS-TKT-006).                                                                    | Must     |
| PMS-EFF-002 | PBI **must** store effort estimate at backlog level.                                                                                           | Must     |
| PMS-EFF-003 | Task **must** store **developer effort** and **QA effort** (numeric; same unit as acknowledgement).                                            | Must     |
| PMS-EFF-004 | Users **must** enter effort when completing acknowledgement, closing dev work, and completing QA (prompt or required field per admin setting). | Must     |
| PMS-EFF-005 | Reports **must** aggregate effort by project, sprint, role, and date range (phase 6).                                                          | Must     |

---

## PMS-REL — Release traceability

| ID          | Requirement                                                                                   | Priority |
| ----------- | --------------------------------------------------------------------------------------------- | -------- |
| PMS-REL-001 | **Release** entity **must** have: project, name or version, **release date**, status.         | Must     |
| PMS-REL-002 | Done tasks and completed backlog items **must** record `releaseId` and/or **release date**.   | Must     |
| PMS-REL-003 | Every shipped item **must** be traceable to **sprint** (completed or active) and **release**. | Must     |
| PMS-REL-004 | `PM` and `ADMIN` **must** create releases and assign release date to completed work.          | Must     |

---

## PMS-WS — Workspace

| ID         | Requirement                                      | Priority |
| ---------- | ------------------------------------------------ | -------- |
| PMS-WS-001 | Single seeded `Workspace` in v1.                 | Must     |
| PMS-WS-002 | All projects **must** reference `workspaceId`.   | Must     |
| PMS-WS-003 | Queries **must** scope by current workspace.     | Must     |
| PMS-WS-004 | Display name via `org_name` or `Workspace.name`. | Must     |
| PMS-WS-005 | No workspace switcher in v1.                     | Must     |

---

## PMS-PRJ — Projects

| ID          | Requirement                                                            | Priority |
| ----------- | ---------------------------------------------------------------------- | -------- |
| PMS-PRJ-001 | Project: name, key, description, `ACTIVE`/`ARCHIVED`.                  | Must     |
| PMS-PRJ-002 | `PM`/`ADMIN` create and archive.                                       | Must     |
| PMS-PRJ-003 | Hub links: tickets, master backlog, sprints, board, releases, reports. | Must     |
| PMS-PRJ-004 | Archived project: no new tickets or task changes.                      | Must     |

---

## PMS-EPC — Epics (optional grouping)

| ID          | Requirement                                                 | Priority |
| ----------- | ----------------------------------------------------------- | -------- |
| PMS-EPC-001 | Epic per project; backlog items **may** reference `epicId`. | Should   |
| PMS-EPC-002 | `PM`/`ADMIN` manage epics.                                  | Should   |

---

## PMS-BRD — Views and board

| ID          | Requirement                                                                                          | Priority |
| ----------- | ---------------------------------------------------------------------------------------------------- | -------- |
| PMS-BRD-001 | Board **must** show tasks (and optionally backlog items in sprint) by status columns.                | Must     |
| PMS-BRD-002 | List, calendar, Gantt, people **must** filter by `projectId`, `sprintId`, kind PBI/BUG, task status. | Must     |
| PMS-BRD-003 | Drag on board **must** call task or backlog status APIs with permission checks.                      | Must     |
| PMS-BRD-004 | Legacy `/issues` **may** redirect or alias to project backlog view.                                  | Should   |

---

## PMS-RPT — Reports and dashboards

| ID          | Requirement                                                                           | Priority |
| ----------- | ------------------------------------------------------------------------------------- | -------- |
| PMS-RPT-001 | Developer dashboard **must** remain; add active sprint tasks.                         | Must     |
| PMS-RPT-002 | PM progress **must** add project, sprint, release selectors.                          | Must     |
| PMS-RPT-003 | Sprint report: committed story points, done points, burndown.                         | Must     |
| PMS-RPT-004 | Effort report by stage (ack, dev, QA) per PMS-EFF-005.                                | Must     |
| PMS-RPT-005 | Ticket intake metrics (open, ageing, time-to-ack) **should** ship post core workflow. | Should   |

---

## PMS-ADM — Administration and integrations

| ID          | Requirement                                                                                      | Priority |
| ----------- | ------------------------------------------------------------------------------------------------ | -------- |
| PMS-ADM-001 | Roles: `MANAGEMENT`, `QA`, `DEVELOPER`, `PM`, `ADMIN`.                                           | Must     |
| PMS-ADM-002 | Admin manages users including `MANAGEMENT`.                                                      | Must     |
| PMS-ADM-003 | Notifications for: info request, acknowledgement, triage, sprint assignment, QA fail/pass, chat. | Must     |
| PMS-ADM-004 | MCP/API updated for tickets, backlog items, tasks, effort fields.                                | Must     |
| PMS-ADM-005 | Chat **must** remain on backlog item and/or task threads (extend from issue-only).               | Must     |

---

## PMS-NFR — Non-functional

| ID          | Requirement                                                                          | Priority |
| ----------- | ------------------------------------------------------------------------------------ | -------- |
| PMS-NFR-001 | Next.js, Auth.js, Prisma 7, PostgreSQL.                                              | Must     |
| PMS-NFR-002 | In-app notification polling unless upgraded.                                         | Must     |
| PMS-NFR-003 | Thai + English i18n for all new UI.                                                  | Must     |
| PMS-NFR-004 | Unit tests for ticket state machine, sprint Tuesday rule, pull-to-task, permissions. | Must     |
| PMS-NFR-005 | No secrets in client; auth unchanged for admin gates.                                | Must     |

---

## Incident path (diagram 2.1) — product rules

| Diagram step                     | Requirement ID              |
| -------------------------------- | --------------------------- |
| Priority decision                | PMS-TKT-008 (severity)      |
| Send to backlog                  | PMS-TKT-010                 |
| Accept / assign (tier execution) | PMS-TSK-001, PMS-BL-007     |
| Knowledge base                   | PMS-BL-006 (findings field) |
| Test                             | PMS-QA-001–005              |

## Request path (diagram 2.2–2.3) — product rules

| Diagram step                         | Requirement ID         |
| ------------------------------------ | ---------------------- |
| Priority / severity                  | PMS-TKT-008            |
| Functional requirements + user story | PMS-BL-004, PMS-BL-005 |
| Send to backlog                      | PMS-TKT-010            |
| PM sprint selection                  | PMS-SPR-004            |
| Create task in sprint                | PMS-TSK-001            |

---

## Dependency sketch

```mermaid
flowchart TD
  TKT[PMS-TKT]
  BL[PMS-BL]
  SPR[PMS-SPR]
  TSK[PMS-TSK]
  QA[PMS-QA]
  EFF[PMS-EFF]
  REL[PMS-REL]
  TKT --> BL
  BL --> SPR
  SPR --> TSK
  TSK --> QA
  TKT --> EFF
  BL --> EFF
  TSK --> EFF
  QA --> EFF
  TSK --> REL
  BL --> REL
```

---

## Acceptance themes

| Theme       | Example                                                          |
| ----------- | ---------------------------------------------------------------- |
| Intake loop | Ticket stays `OPEN`/`NEEDS_INFO` until ack; effort saved on ack  |
| Triage      | Request → PBI with user story; incident → BUG with severity HIGH |
| Sprint      | Cannot start two actives; Tuesday+14d default                    |
| Pull        | Pull without active sprint denied                                |
| QA loop     | Fail returns task to dev; pass sets release fields               |
| Migration   | Legacy issue code `42` still searchable as BUG                   |

---

## Superseded requirements (from prior Scrum-only draft)

The following concepts are **replaced** by this document: work item types `STORY`/`TASK`/`BUG` on a single `Issue` row; QA-only create issue; effort out of scope. Implementation plan phases in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) supersede the prior phased plan.
