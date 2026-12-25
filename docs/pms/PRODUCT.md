# Product brief — Full PMS (ticket to release)

## Vision

Evolve **QA Issue Opener** into **full project management software** for software delivery teams. The spine of the product is the **ticket-to-release workflow** defined by product management: management raises tickets, delivery acknowledges and triages them, the PM plans sprints, developers pull work into tasks, and QA tests until release—with **effort recorded at every stage**.

The app keeps proven building blocks: authenticated roles, issue codes, multi-view work surfaces (list, calendar, Gantt, people, board), per-item chat, notifications, test cases, dashboards, admin, API keys, and MCP. It extends them with **tickets**, **master backlog** (`PBI` / `BUG`), **sprints**, **tasks**, **releases**, and **effort**.

Shipping starts with **one workspace** (all users share the same projects). The data model includes `Workspace` so membership and multiple tenants can follow later.

User-facing UI stays **Thai-first** (see `DESIGN.md`). This document is English for developers and stakeholders.

## Problem

The current tool is strong for **developer–QA defect handling** but weak for **intake from management**, formal **acknowledgement and triage**, **PBI-shaped requests**, **sprint execution via tasks**, and **effort traceability** from ticket through release.

Full PMS answers:

- Who asked for what, and is the request clear enough to acknowledge?
- Is this an **incident** or a **request**, and how severe is it?
- What lives on the **master backlog**, and what enters the **current sprint**?
- What **tasks** did developers create when they pulled sprint work, and what effort did dev and QA spend?
- Which **sprint** and **release** did each item ship in?

## Ticket-to-release flow

Aligned with the PM workflow diagram (intake → incident/request paths → master backlog → sprint → task → QA).

```mermaid
flowchart TD
  intake[TicketIntake]
  ack[Acknowledgement]
  triage[Triage]
  pbi[PBI_Request]
  bug[BUG_Incident]
  backlog[MasterBacklog]
  sprint[Sprint]
  task[Task]
  qa[QATest]
  release[Release]
  intake --> ack
  ack -->|needs_info| intake
  ack --> triage
  triage -->|REQUEST| pbi
  triage -->|INCIDENT| bug
  pbi --> backlog
  bug --> backlog
  backlog -->|PM_plans| sprint
  sprint -->|developer_pulls| task
  task --> dev[Development]
  dev --> qa
  qa -->|fail| dev
  qa -->|pass| release
```

**Hierarchy:** Master backlog holds **PBI** (request) and **BUG** (incident). Each may have one or more **Tasks** created when a developer pulls that backlog item into the active sprint.

## Roles and duties

| Actor                  | In product                                     | Primary duties                                                                                      |
| ---------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Management team**    | Role `MANAGEMENT` (typical ticket opener)      | Open tickets describing desired outcome or fault; respond when information is requested             |
| **Any signed-in user** | All roles                                      | May open a ticket (management is the intended primary opener)                                       |
| **Acknowledger**       | Any signed-in user (duty, not a separate role) | Review ticket detail; request more info or acknowledge; classify type and severity; send to backlog |
| **PM**                 | Role `PM`                                      | Functional requirements on PBIs, backlog order, sprint planning, release dates                      |
| **Developer**          | Role `DEVELOPER`                               | Pull sprint backlog items (creates task), implement, log dev effort, hand to QA                     |
| **QA**                 | Role `QA`                                      | Write test cases, execute tests, log QA effort, pass or send back to developer                      |
| **Administrator**      | Role `ADMIN`                                   | Users, workspace settings, overrides, delete, full audit visibility                                 |

## Core entities

| Entity          | Purpose                                                              |
| --------------- | -------------------------------------------------------------------- |
| **Workspace**   | Tenant boundary (v1: single seeded instance)                         |
| **Project**     | Product or program container for tickets, backlog, sprints, releases |
| **Ticket**      | Intake record before backlog; tracks acknowledgement and triage      |
| **BacklogItem** | `PBI` or `BUG` on master backlog; created from triaged ticket        |
| **Epic**        | Optional grouping of backlog items within a project                  |
| **Sprint**      | Time box (two weeks, Tuesday start); PM commits backlog items        |
| **Task**        | Execution unit created when developer pulls a sprint item            |
| **Release**     | Shippable milestone; items trace sprint + release date               |
| **TestCase**    | Existing QA module; links to BUG or task execution context           |
| **ActivityLog** | Audit of actions (extended per backlog item and task)                |

### Ticket

- What management wants built or fixed, in detail.
- Lifecycle: open → needs info (loop with opener) → acknowledged → triaged → sent to backlog (or cancelled).
- Records: opener, acknowledger, acknowledgement timestamp, **acknowledgement effort**.

### Backlog item — PBI (request)

- Functional requirements, user story, story points, effort **estimate**.
- PM may enrich after triage and before or during sprint planning.
- Full audit trail on the item.

### Backlog item — BUG (incident)

- Incident fields: reproduction, expected/actual, media URLs, scope, severity.
- Optional knowledge / findings field (from incident path in diagram).
- May forward to deeper support tiers in process; product records assignee and status.

### Task

- Created when a **developer pulls** a backlog item assigned to the **current sprint** (not pre-created for all items).
- Status drives dev → QA loop.
- Records: dev effort, QA effort, completion date, release date (or link to `Release`).

### Severity

Unified scale for triage and bugs: **COSMETIC**, **LOW**, **MEDIUM**, **HIGH**, **BLOCKER**.

Migration from today’s issue severity: `COSMETIC` unchanged; `MINOR` → `LOW`; `MAJOR` → `MEDIUM`; `BLOCKER` unchanged; **HIGH** is new.

## Current app → full PMS mapping

| Today                                        | Target                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `Issue` created by QA only                   | **Ticket** intake (any user); legacy issues become triaged **BUG** backlog items                 |
| Acknowledge on start work (`acknowledgedAt`) | Formal **ticket acknowledgement** with effort before backlog                                     |
| Issue status workflow                        | **Task** status for sprint execution; **BUG** retention of QA verification loop where applicable |
| `/issues` list + views                       | **Backlog** + **sprint** + **tasks** views; project-scoped list/board/calendar/Gantt/people      |
| Test cases → `issueId`                       | Test cases link to **BUG** backlog item and/or **Task**                                          |
| `ActivityLog`                                | Per-ticket, backlog item, and task audit entries                                                 |
| No effort fields                             | **Effort** on acknowledgement, estimates on PBI, dev/QA on task                                  |
| `PM` + `/progress`                           | Sprint, release, burndown, **effort** summaries                                                  |

Internal code may keep the `Issue` table name through early phases, mapping to `BacklogItem` / `BUG` in the API and UI until a rename phase.

## In scope (full PMS v1)

- Ticket intake, info request, acknowledgement, triage (incident vs request + severity)
- Master backlog: PBI and BUG, rank, audit
- Projects, optional epics, workspace (single)
- Sprints: two-week, Tuesday start, one active per project, PM selection
- Pull-to-task in active sprint
- Dev → QA loop with fail-back to developer
- Effort: acknowledgement, estimate, developer, QA
- Release and sprint traceability on backlog items and tasks
- Board, list, calendar, Gantt, people (project/sprint aware)
- Test cases, import, QA report, dev dashboard, PM progress (+ sprint/effort)
- Chat, notifications (extended event types), admin, API keys, MCP
- Role `MANAGEMENT`

## Out of scope (v1)

- Multiple workspaces with invites and billing
- Custom per-project workflows
- Docs/wiki, OKRs, time sheets unrelated to ticket/task effort
- File uploads (media remains URL-only on incidents)
- Email / push notifications
- Automated test execution inside PMS
- Full ITIL tier-3 handoff system (record assignee/status only)

## Success criteria (documentation)

Stakeholders agree on [REQUIREMENTS.md](./REQUIREMENTS.md) before implementation.

## Success criteria (delivery)

- Management opens a ticket; acknowledger rejects insufficient info and later acknowledges with effort recorded.
- Request triages to PBI with user story and points; incident triages to BUG with severity.
- PM moves items into a Tuesday two-week sprint; developer pull creates a task; QA fail returns task to dev; pass sets release traceability.
- Legacy issues appear as BUG items with codes and history preserved.

## Related documents

- [REQUIREMENTS.md](./REQUIREMENTS.md) — `PMS-*` functional requirements
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — phased engineering
- [../IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) — historical QA-only notes
- [../../DESIGN.md](../../DESIGN.md) — UI tokens and layout

## Branding

Package name may remain `qa-issue-opener` until rename. Display name from workspace `org_name`. UI may say “ticket”, “backlog”, and “task” in Thai copy when implemented.
