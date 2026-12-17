# Functional requirements — PMS (Scrum)

Requirements use stable IDs for traceability in issues, tests, and the implementation plan. **Must** = required for v1 unless marked **Should** or **Could**.

**References:** [PRODUCT.md](./PRODUCT.md), current schema [`prisma/schema.prisma`](../../prisma/schema.prisma), permissions [`src/lib/permissions.ts`](../../src/lib/permissions.ts).

---

## Feature summary

| Area          | Features                                                             |
| ------------- | -------------------------------------------------------------------- |
| Workspace     | Single default workspace; org display name; future multi-tenant seam |
| Projects      | CRUD (create/archive), project hub, optional short key for codes     |
| Epics         | Per-project epic list and lifecycle                                  |
| Sprints       | Plan / active / closed; dates; goal; one active sprint per project   |
| Work items    | Types: Story, Task, Bug; project/epic/sprint/parent; points; rank    |
| Backlog       | Unsprinted ordered list; PM reorder                                  |
| Views         | List, board, calendar, Gantt, people (project-aware)                 |
| Collaboration | Per-item chat, notifications, activity log (unchanged behavior)      |
| QA            | Test cases, import, link to bug                                      |
| Reports       | QA report, dev dashboard, PM progress, sprint scope & burndown       |
| Admin         | Users, roles, workspace settings, API keys, MCP                      |

---

## PMS-WS — Workspace

| ID         | Requirement                                                                                                                          | Priority |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| PMS-WS-001 | The system **must** persist exactly one `Workspace` row in v1, created at seed/migration time.                                       | Must     |
| PMS-WS-002 | Every `Project` **must** reference a `workspaceId`.                                                                                  | Must     |
| PMS-WS-003 | All project and work-item queries **must** filter by the current workspace (resolved from the single workspace in v1).               | Must     |
| PMS-WS-004 | Workspace display name **must** continue to use `AppSetting` key `org_name` (or equivalent field on `Workspace`) for the app chrome. | Must     |
| PMS-WS-005 | The system **must not** expose workspace switcher, invites, or billing in v1.                                                        | Must     |
| PMS-WS-006 | Data model **should** allow adding `WorkspaceMember` in a future release without breaking project foreign keys.                      | Should   |

---

## PMS-PRJ — Projects

| ID          | Requirement                                                                                                                                         | Priority |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-PRJ-001 | A project **must** have: name, short `key` (unique per workspace, e.g. `HS` for Home Store), description (optional), status `ACTIVE` or `ARCHIVED`. | Must     |
| PMS-PRJ-002 | `PM` and `ADMIN` **must** be able to create and archive projects.                                                                                   | Must     |
| PMS-PRJ-003 | `QA` and `DEVELOPER` **must** be able to view active projects and work within them.                                                                 | Must     |
| PMS-PRJ-004 | Archived projects **must** be read-only for work changes (no new issues, no status changes); list/detail remain visible.                            | Must     |
| PMS-PRJ-005 | Migration **must** create a default project (e.g. “Default”) and assign all existing issues to it with `type = BUG`.                                | Must     |
| PMS-PRJ-006 | Project hub **must** surface links to backlog, active sprint, board, epics, and reports for that project.                                           | Must     |
| PMS-PRJ-007 | Issue `code` generation **should** optionally prefix with project key in a later sub-phase; v1 **may** keep global numeric codes.                   | Could    |

---

## PMS-EPC — Epics

| ID          | Requirement                                                                                       | Priority |
| ----------- | ------------------------------------------------------------------------------------------------- | -------- |
| PMS-EPC-001 | An epic **must** belong to exactly one project.                                                   | Must     |
| PMS-EPC-002 | An epic **must** have: title, description (optional), status `OPEN`, `IN_PROGRESS`, or `DONE`.    | Must     |
| PMS-EPC-003 | `PM` and `ADMIN` **must** create, edit, and close epics.                                          | Must     |
| PMS-EPC-004 | Work items **may** reference `epicId`; filter by epic on backlog and list.                        | Must     |
| PMS-EPC-005 | Epic detail **should** list child work items and aggregated story points (sum of non-done items). | Should   |

---

## PMS-SPR — Sprints

| ID          | Requirement                                                                                                                        | Priority |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-SPR-001 | A sprint **must** belong to exactly one project.                                                                                   | Must     |
| PMS-SPR-002 | A sprint **must** have: name, goal (optional), `startDate`, `endDate`, state `PLANNED`, `ACTIVE`, or `CLOSED`.                     | Must     |
| PMS-SPR-003 | At most one `ACTIVE` sprint **must** exist per project at any time.                                                                | Must     |
| PMS-SPR-004 | `PM` and `ADMIN` **must** create sprints, start (`PLANNED` → `ACTIVE`), and close (`ACTIVE` → `CLOSED`).                           | Must     |
| PMS-SPR-005 | Starting a sprint **must** require defined start and end dates; end **must** be on or after start.                                 | Must     |
| PMS-SPR-006 | Adding work to a sprint **must** set `sprintId` on the work item; removing **must** clear `sprintId` and return item to backlog.   | Must     |
| PMS-SPR-007 | Closing a sprint **must** prompt for unfinished items: move to backlog (clear sprint) or move to a selected next `PLANNED` sprint. | Must     |
| PMS-SPR-008 | `PLANNED` sprints **may** receive backlog items before start.                                                                      | Should   |

---

## PMS-WI — Work items (Issue extension)

| ID         | Requirement                                                                                                                                      | Priority |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| PMS-WI-001 | Work item type **must** be one of `STORY`, `TASK`, `BUG` (enum on `Issue`).                                                                      | Must     |
| PMS-WI-002 | Every work item **must** have `projectId` after migration (nullable only during migration window).                                               | Must     |
| PMS-WI-003 | Story points **must** be optional; allowed values **must** be `1`, `2`, `3`, `5`, `8`, `13`, or empty.                                           | Must     |
| PMS-WI-004 | `TASK` **may** set `parentId` to a `STORY` in the same project.                                                                                  | Must     |
| PMS-WI-005 | `BUG` **may** set optional `parentId`, `epicId`, `sprintId` for planning.                                                                        | Must     |
| PMS-WI-006 | Backlog rank **must** be a numeric `rank` per project for items with `sprintId = null`; lower rank = higher in backlog.                          | Must     |
| PMS-WI-007 | Creating a `STORY` or `TASK` **must** be allowed for `PM`, `ADMIN`, and `DEVELOPER`; `QA` **must** create `BUG` only (same as today for issues). | Must     |
| PMS-WI-008 | `BUG` **must** retain: reproduction steps, expected/actual, media URLs, scope, severity (triaged by dev), QA edit lock rules.                    | Must     |
| PMS-WI-009 | `STORY`/`TASK` **must not** require bug-only fields; severity **may** be null.                                                                   | Must     |
| PMS-WI-010 | Status workflow for `BUG` **must** remain QA/DEV split per [`src/lib/types.ts`](../../src/lib/types.ts).                                         | Must     |
| PMS-WI-011 | Status workflow for `STORY`/`TASK` **must** use DEV transitions only; QA **must not** see QA-verification statuses unless type is `BUG`.         | Must     |
| PMS-WI-012 | Done for stories/tasks **must** map to status `RESOLVED`; cancelled **must** map to `CLOSED`.                                                    | Must     |
| PMS-WI-013 | Assignee, start date, due date, chat, notifications **must** behave as today, scoped by project in URLs/filters.                                 | Must     |
| PMS-WI-014 | Deleting work items **must** remain `ADMIN` only.                                                                                                | Must     |

---

## PMS-BRD — Backlog and board

| ID          | Requirement                                                                                                                                 | Priority |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-BRD-001 | Project backlog view **must** list items where `sprintId` is null, ordered by `rank`.                                                       | Must     |
| PMS-BRD-002 | `PM` and `ADMIN` **must** reorder backlog (update `rank`).                                                                                  | Must     |
| PMS-BRD-003 | Board view **must** be available per project (and for active sprint filter).                                                                | Must     |
| PMS-BRD-004 | Board columns **must** reflect statuses applicable to the filtered work types (bugs vs stories).                                            | Must     |
| PMS-BRD-005 | Drag-and-drop to another column **must** call existing status transition API; **must** fail with clear error if `canTransitionTo` is false. | Must     |
| PMS-BRD-006 | List, calendar, Gantt, and people views **must** accept `projectId` (and optional `sprintId`) query params.                                 | Must     |
| PMS-BRD-007 | Global `/issues` **may** remain as cross-project view for `ADMIN`/`PM` with project filter.                                                 | Should   |

---

## PMS-QA — Test cases and QA module

| ID         | Requirement                                                                                    | Priority |
| ---------- | ---------------------------------------------------------------------------------------------- | -------- |
| PMS-QA-001 | Test case CRUD, CSV import, and suite ordering **must** remain as implemented.                 | Must     |
| PMS-QA-002 | Linking a test case to a bug (`issueId`) **must** remain; linked issue **must** be type `BUG`. | Must     |
| PMS-QA-003 | Test case list **may** filter by project via linked bug’s `projectId`.                         | Should   |
| PMS-QA-004 | QA report (`/report`) **must** remain for `QA` role.                                           | Must     |
| PMS-QA-005 | Workspace settings `require_media_url` and `auto_assign_on_ack` **must** apply to bugs.        | Must     |

---

## PMS-RPT — Reports and dashboards

| ID          | Requirement                                                                                                                                                                                         | Priority |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-RPT-001 | Developer dashboard (`/dashboard`) **must** remain for `DEVELOPER`, `PM`, `ADMIN`.                                                                                                                  | Must     |
| PMS-RPT-002 | PM progress (`/progress`) **must** remain and **should** gain project/sprint selectors.                                                                                                             | Should   |
| PMS-RPT-003 | Sprint report **must** show: committed story points (sum at sprint start or current sprint membership), done points (items in `RESOLVED` with type story/task, or bugs verified per product rules). | Must     |
| PMS-RPT-004 | Burndown **must** chart remaining points (or item count if no points) by day using `IssueStatusHistory` and sprint date range.                                                                      | Must     |
| PMS-RPT-005 | Velocity (average done points per closed sprint) **should** ship after board + sprint report; document as phase 6+.                                                                                 | Should   |

---

## PMS-ADM — Administration, auth, integrations

| ID          | Requirement                                                                                                                                                                  | Priority |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-ADM-001 | Roles **must** remain `QA`, `DEVELOPER`, `PM`, `ADMIN`.                                                                                                                      | Must     |
| PMS-ADM-002 | User management and activity log **must** remain admin-only.                                                                                                                 | Must     |
| PMS-ADM-003 | Personal settings (theme, locale, density, API keys) **must** remain on `/settings`.                                                                                         | Must     |
| PMS-ADM-004 | MCP and REST APIs **must** be updated in phases to accept `projectId` / type where relevant; backward-compatible issue endpoints **should** work for bugs during transition. | Should   |
| PMS-ADM-005 | `PM` **must** gain `statusOptionsFor` participation where needed to move stories on the board (same DEV map as developer).                                                   | Must     |

---

## PMS-NFR — Non-functional

| ID          | Requirement                                                                                                      | Priority |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| PMS-NFR-001 | Stack **must** stay Next.js App Router, Auth.js, Prisma 7, PostgreSQL.                                           | Must     |
| PMS-NFR-002 | Notifications **must** remain in-app polling unless explicitly upgraded later.                                   | Must     |
| PMS-NFR-003 | Thai UI strings **must** be added/updated in `src/i18n/messages/th.ts` for new surfaces; English in `en.ts`.     | Must     |
| PMS-NFR-004 | Accessibility **should** match current patterns (focus ring, keyboard on board).                                 | Should   |
| PMS-NFR-005 | Automated tests **must** cover new pure logic (rank, sprint rules, point validation, type-specific permissions). | Must     |

---

## Requirement dependency sketch

```mermaid
flowchart TD
  WS[PMS-WS]
  PRJ[PMS-PRJ]
  EPC[PMS-EPC]
  SPR[PMS-SPR]
  WI[PMS-WI]
  BRD[PMS-BRD]
  RPT[PMS-RPT]
  WS --> PRJ
  PRJ --> EPC
  PRJ --> SPR
  PRJ --> WI
  EPC --> WI
  SPR --> WI
  WI --> BRD
  SPR --> RPT
  WI --> RPT
```

---

## Acceptance themes (for test planning)

| Theme            | Example acceptance                                                                  |
| ---------------- | ----------------------------------------------------------------------------------- |
| Migration        | All legacy issues visible under default project as bugs; codes unchanged            |
| Sprint lifecycle | Cannot start two active sprints; close sprint moves incomplete work per user choice |
| Permissions      | QA cannot create story; PM can reorder backlog; drag denied on illegal bug status   |
| Regression       | Linked test case still opens bug detail; chat notification on new message           |

---

## Open decisions (record when resolved)

| Topic                      | Default in spec                                             | Decision |
| -------------------------- | ----------------------------------------------------------- | -------- |
| Story/task status labels   | Reuse enum; UI labels “Done” for `RESOLVED` on non-bugs     | —        |
| Points on bugs             | Optional; excluded from sprint commitment unless PM assigns | —        |
| Cross-project issue list   | Admins/PM only                                              | —        |
| Project-scoped issue codes | Defer; global `seq` continues                               | —        |
