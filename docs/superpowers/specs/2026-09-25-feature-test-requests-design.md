# Feature Test Requests Design

## Goal

Developers request QA to test a new feature (separate from bug Issues). QA can later open Issues linked to that request. Done is automatic when no unfinished linked Issues remain; Cancel is manual.

## Model

- `FeatureRequest`: title, description, status, createdBy
- Statuses: OPEN → IN_TESTING → DONE | FAILED | CANCELLED
- `Issue.featureRequestId` optional FK

## Rules

- Create: DEVELOPER/ADMIN; title + description; notify QA
- Start / Complete / Fail / Cancel: role-gated actions
- Linking an unfinished Issue → FAILED (except CANCELLED)
- FAILED + zero unfinished Issues → DONE
- Clean pass: QA Complete from IN_TESTING when unfinished = 0
- Cancel never auto-reopens

## Surfaces

- `/feature-requests`, `/feature-requests/new`, `/feature-requests/[id]`
- Issue create: optional related feature request (+ query prefill)
- MCP out of scope for v1
