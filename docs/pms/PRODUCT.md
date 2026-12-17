# Product brief — Project management software (PMS)

## Vision

Evolve **QA Issue Opener** from a QA-focused defect tracker into **internal project management software** for delivery teams. The product keeps what already works—issue codes, role workflows, test cases, multi-view work surfaces, chat, and notifications—and adds **Scrum planning**: projects, epics, sprints, story points, backlog ordering, and a board.

Shipping starts with **one workspace** (all signed-in users see the same projects). The data model includes `Workspace` from day one so **multiple workspaces, membership, and invitations** can follow without replacing projects or work items.

The application UI stays **Thai-first** for user-facing copy (per project conventions). This document is English for developers and stakeholders.

## Problem

Today the tool excels at **reporting and fixing bugs** with a clear QA ↔ developer handshake. It does not answer:

- What are we building this quarter, and under which **project**?
- How is work **grouped** (epics) and **time-boxed** (sprints)?
- What is **planned vs in flight vs done**, including non-bug work (stories and tasks)?
- How much **scope** did we commit to the sprint (story points), and what is left?

PMS adds that layer while **bugs and test cases remain first-class**, not a bolt-on.

## Target personas

| Persona             | Role in app | Primary goals                                                          |
| ------------------- | ----------- | ---------------------------------------------------------------------- |
| **Project manager** | `PM`        | Projects, epics, sprints, backlog order, dates, progress report        |
| **Developer**       | `DEVELOPER` | Pull work, update status, assign, triage severity, ship                |
| **QA tester**       | `QA`        | File bugs, run/link test cases, verify fixes, reopen when needed       |
| **Administrator**   | `ADMIN`     | Users, workspace settings, destructive actions, full workflow override |

All personas share one workspace in v1. There is no guest or client role.

## Product principles

1. **One work-item table** — Stories, tasks, and bugs share the existing `Issue` model (extended with `type` and project links). List, calendar, Gantt, people, chat, and notifications stay unified.
2. **Workflow honesty** — Status transitions remain role-aware (`src/lib/permissions.ts`). The board only offers moves the API already allows.
3. **Bugs stay QA-shaped** — Reproduction fields, severity, scope, media URLs, QA edit lock, and QA-only verification statuses apply to `BUG` only.
4. **Incremental delivery** — Each implementation phase ships usable value; migrate existing issues into a default project as bugs rather than big-bang renames.
5. **Workspace-ready, not workspace-heavy** — v1 seeds one workspace; APIs filter by `workspaceId` internally so multi-tenant UI can land later.

## Current product → PMS mapping

| Today                                          | PMS                                                                                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Global issue list (`/issues`)                  | Work surface scoped by project (and optional cross-project “all work” for admins)                                                  |
| `Issue` row                                    | **Work item**; existing rows become `type = BUG`                                                                                   |
| Issue status workflow (Backlog → … → Resolved) | **Bug** workflow unchanged; **Story/Task** use a simplified dev path (no `SENT_BACK_TO_QA` / `READY_TO_SHIP` unless linked as bug) |
| `PM` role + `/progress`                        | Sprint and project progress; extended with points and burndown                                                                     |
| Test cases module                              | **QA module** unchanged; optional filters by project/sprint                                                                        |
| `AppSetting` / admin workspace settings        | Moves under **workspace** record + existing settings keys (`org_name`, etc.)                                                       |
| MCP + API keys                                 | Remain; scope evolves to project-aware work items in later phases                                                                  |

## Work item types (conceptual)

### Story

User- or business-valued slice of work. Has story points, optional epic, lives in backlog or a sprint. Status for stories: treat `OPEN` as backlog, `IN_PROGRESS` through `DEPLOY_PENDING` as active dev, `RESOLVED` as done (label may read “Done” in UI for non-bug types), `CLOSED` as cancelled.

### Task

Smaller execution unit; may have a **parent story**. Same fields as story; often no story points on the parent if points roll up to the story only (v1: points on each item; rollup is a future enhancement).

### Bug

Current issue behavior: severity, scope, reproduction / expected / actual, media URLs, acknowledge/assign, QA verification at `READY_TO_SHIP` / `SENT_BACK_TO_QA`, reopen. May optionally sit under project, epic, sprint, or parent story for planning visibility.

## Core entities

```mermaid
flowchart LR
  subgraph tenant [Workspace v1 single]
    WS[Workspace]
  end
  WS --> PRJ[Project]
  PRJ --> EPC[Epic]
  PRJ --> SPR[Sprint]
  PRJ --> WI[WorkItem Issue]
  EPC --> WI
  SPR --> WI
  WI --> WI
  WI --> TC[TestCase]
```

## In scope (v1 PMS)

- Workspace (single seeded instance)
- Projects (create, archive, list, detail hub)
- Epics per project
- Sprints per project (plan, start, close; one active sprint per project)
- Backlog ordering (`rank`) for unsprinted items
- Story points (Fibonacci set)
- Board view (status columns, drag → status API)
- Project-scoped filters on existing work views
- Parent/child links (task under story; optional bug under story)
- Sprint report: committed vs done points, simple burndown from status history
- Retain: test cases, CSV import, QA report, developer dashboard, notifications, chat, API keys, MCP, activity log, admin users

## Out of scope (v1)

- Multiple workspaces with invites, billing, or per-workspace roles
- Custom status workflows per project
- Docs/wiki, whiteboards, goals/OKRs
- Time tracking and timesheets
- File uploads (media remains URL-only)
- Email or push notifications
- Issue links beyond parent/child (blocks, relates-to, duplicates)
- Separate `WorkItem` Prisma model duplicating `Issue`
- Automated test execution inside PMS

## Success criteria (documentation phase)

Stakeholders can read [REQUIREMENTS.md](./REQUIREMENTS.md) and agree on **what** will be built and **acceptance-style** behavior before schema migrations start.

## Success criteria (delivery — later)

- PM can run a two-week sprint: backlog → sprint → board → close sprint with unfinished items returned to backlog.
- QA can still file and verify bugs without using sprints.
- Existing production issues appear under a default project as bugs with unchanged codes and history.

## Related documents

- [REQUIREMENTS.md](./REQUIREMENTS.md) — functional requirements (IDs `PMS-*`)
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) — phased engineering plan
- [../IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) — historical QA-only implementation notes
- [../../DESIGN.md](../../DESIGN.md) — UI tokens and layout (product chrome may rebrand; design system stays)

## Naming and branding

The repository package name may remain `qa-issue-opener` until a dedicated rename phase. User-visible product name comes from workspace setting `org_name` (default today: “QA Issue Opener”) and can be updated to a PMS name without code renames. Internal code may keep `Issue` until an explicit rename pass.
