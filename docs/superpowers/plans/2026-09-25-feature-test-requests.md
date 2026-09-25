---
name: Feature test requests
overview: Add a separate Feature Request flow so developers can ask QA to test new features (title + description), with status lifecycle Open → In testing → Done/Failed/Cancelled, optional links from bug Issues, and auto-Done when no unfinished linked issues remain.
todos:
  - id: schema
    content: Add FeatureRequest model, enums, Issue.featureRequestId, notification types; migrate
    status: completed
  - id: service
    content: Permissions, validators, feature-requests service + issue create/status recompute hooks
    status: completed
  - id: api
    content: REST routes for feature-requests; extend issue create with featureRequestId
    status: completed
  - id: ui
    content: List/new/detail pages, nav, issue form picker + deep link, issue detail chip
    status: in_progress
  - id: i18n-verify
    content: EN/TH strings and verify Open→In testing→Done/Failed/Cancel flows
    status: pending
isProject: false
---

# Feature Test Requests Implementation Plan

> Design approved in brainstorming. On execution: save design to `docs/superpowers/specs/2026-09-25-feature-test-requests-design.md` and this plan to `docs/superpowers/plans/2026-09-25-feature-test-requests.md`.

**Goal:** Developers request QA to test a feature; QA tracks testing separately from bug Issues and can open/link Issues against the request; Done is automatic when no unfinished linked Issues remain (Cancel is manual).

**Architecture:** New `FeatureRequest` Prisma model + optional `Issue.featureRequestId`. Separate list/detail/create pages under `/feature-requests`. Service layer mirrors [`src/lib/services/issues.ts`](src/lib/services/issues.ts) patterns (permissions, notify, status transitions). Auto-recompute Done/Failed when Issues are created or their status changes.

**Tech stack:** Existing Next.js app, Prisma/Postgres, i18n EN/TH, role permissions.

## Status rules (locked)

- Statuses: `OPEN` → `IN_TESTING` → `DONE` | `FAILED` | `CANCELLED`
- Unfinished Issue = not `RESOLVED` and not `CLOSED`
- Creating a linked Issue while request is `IN_TESTING` → set `FAILED`
- When request is `IN_TESTING` or `FAILED` and unfinished linked Issues = 0 → set `DONE` (includes never-linked case after QA finishes with no bugs — see note below)
- `CANCELLED` is manual only; never auto-un-cancel
- **Done after clean pass:** QA needs a path to Done with zero Issues. With auto-only Done, treat “mark testing complete with no bugs” as: if `IN_TESTING` and unfinished count = 0, allow QA action **Complete** that sets `DONE` (same end state as auto). Auto path still handles Failed → all bugs finished → `DONE`.

```mermaid
flowchart LR
  Dev[Developer] -->|create| Open[OPEN]
  Open -->|QA start| Testing[IN_TESTING]
  Testing -->|Complete no bugs| Done[DONE]
  Testing -->|Open bug| Failed[FAILED]
  Failed -->|all linked finished| Done
  Open -->|cancel| Cancelled[CANCELLED]
  Testing -->|cancel| Cancelled
  Failed -->|cancel| Cancelled
```

## Schema ([prisma/schema.prisma](prisma/schema.prisma))

- Enum `FeatureRequestStatus`: `OPEN`, `IN_TESTING`, `DONE`, `FAILED`, `CANCELLED`
- Model `FeatureRequest`: `id`, `title`, `description`, `status`, `createdById`, timestamps; relations to creator + `issues Issue[]`
- `Issue.featureRequestId String?` + index + relation
- `NotificationType`: add `FEATURE_REQUEST_CREATED`, `FEATURE_REQUEST_STATUS_CHANGED`
- `Notification.featureRequestId String?` (parallel to optional `issueId`) so FR notifications deep-link

## Permissions / validation / service

- [`src/lib/permissions.ts`](src/lib/permissions.ts): `canCreateFeatureRequest` (DEVELOPER, ADMIN), `canViewFeatureRequests` (all roles), `canTransitionFeatureRequest`, `canCancelFeatureRequest` (creator, QA, ADMIN), `canCompleteFeatureRequest` (QA, ADMIN)
- [`src/lib/validators.ts`](src/lib/validators.ts): create schema (title min 3, description min 3); status update schema
- New [`src/lib/services/feature-requests.ts`](src/lib/services/feature-requests.ts): create (notify QA), list, get, transition, cancel, complete, `recomputeFeatureRequestStatus(featureRequestId)`
- Hook recompute from [`src/lib/services/issues.ts`](src/lib/services/issues.ts) on create (when `featureRequestId` set) and on status updates

## API

- `POST/GET /api/feature-requests`
- `GET/PATCH /api/feature-requests/[id]` (status actions: start / fail / complete / cancel)
- Extend `POST /api/issues` + [`issueCreateSchema`](src/lib/validators.ts) with optional `featureRequestId`
- MCP: out of scope for v1

## UI

- Nav in [`src/components/app-shell.tsx`](src/components/app-shell.tsx): Feature requests for all roles; New feature request for DEVELOPER/ADMIN
- Pages (mirror issues patterns):
  - `/feature-requests` list + status filter
  - `/feature-requests/new` form (title + description)
  - `/feature-requests/[id]` detail: description, actions, linked Issues, **Open bug** → `/issues/new?featureRequestId=…`
- Update [`src/app/(app)/issues/new/`](<src/app/(app)/issues/new/>): optional related feature request picker; prefill from query
- Issue detail: show linked feature request chip/link when present
- i18n: [`src/i18n/messages/en.ts`](src/i18n/messages/en.ts) + `th.ts`

## Implementation order

1. Schema + migration + generate client
2. Permissions, validators, feature-request service + issue hooks for recompute
3. API routes
4. UI pages + nav + issue form link
5. i18n + smoke-check flows (create → start → complete; create → fail → link issue → resolve → Done; cancel)

## Out of scope

- MCP tools for feature requests
- Chat on feature requests
- Assignee on feature requests
- Scope/severity/media on feature requests
