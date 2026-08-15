# Shape brief — QA Issue Opener (whole product)

Confirmed: keep the incumbent visual world; plan every screen. Assumed (round 2 unanswered): tighten the **role-true loop**, not a look-only inventory and not list-scan as the sole goal.

Visitor mode: **Operate**.

## 1. Job and audience

QA, developers, and admins on one internal ecommerce/ops team. They arrive authenticated, often mid-incident, bilingual (EN/TH). Each person’s home must make the **allowed next action** obvious: QA reports and tracks verification; developers triage, assign, and move status; admins keep people and workspace.

## 2. Outcome and proof

Primary job: a reproducible issue moves from report → triage → deploy → QA verification without leaving the app.

Proof the product already owns: role-gated status transitions; developer-triaged severity (may be empty); URL-only media; in-app bell (no email); per-issue chat; org name as workspace setting.

Success: a tester can file in one pass; a developer can pick up, set severity/assignee, and advance status; both stay in the issue thread and bell.

## 3. Selected direction

**Visual authority:** established in code (no DESIGN.md). Cool violet ops console, Geist sans/mono, light/dark, compact/comfortable density, shadcn/Radix, Lucide, sidebar shell. Shape **inherits** this world; do not run a replacement-direction tournament.

**Structural thesis:** Role home → queue → issue as the unit of work. Detail is a **workbench**: status/severity/assignee and lock state sit above evidence; chat is the coordination loop, not a sidebar afterthought.

**Sequence:** Login → role home (QA Report, Dev/Admin Dashboard) → Issues list → New issue (QA) or Detail → Settings / Admin as secondary.

**Focal moment:** On issue detail, the current person sees **what they can do now** (next status, assign, edit-if-unlocked, or wait + chat) before they see the full form.

**Implementation consequence (when a later command builds):** composition and copy/hierarchy changes inside existing tokens and components; no new identity. Code-led default (`buildPath: code`).

## 4. Scope and boundaries

- **Fidelity:** production UX plan for a later craft/build, not code in this command.
- **Breadth:** Login, Report, Dashboard, Issues list, New issue, Issue detail (+ chat, history), Settings, Admin people, Admin workspace.
- **Untouched product truth:** credentials auth; no SSO/email/invites/password reset; no file uploads; severity not set by QA on create; QA edit lock after leaving Backlog/Re-open.
- **Anti-goals:** generic public bug-tracker chrome; marketing voice; multi-tenant marketplace; replacing Geist/violet without an explicit redesign.

## 5. States and ranges

- Empty: no issues / no matches / no notifications / no chat yet — teach the next action.
- Loading: existing page skeletons (`PageLoading`), not a centered spinner as the only pattern.
- Error: login failure, API toast + field errors, permission (wrong role).
- Overflow: 50-row issue pages; long Thai labels; many media URLs; long chat.
- Expert: filters (status, scope, ownership), compact density, dark theme under office lighting.

Typical issue: title + steps + expected/actual + 1–3 media URLs. Max: long repro + many URLs + dense chat.

## 6. Interaction and layout

- **Shell:** persistent nav by role; bell + appearance + locale always reachable; current role visible.
- **Homes:** QA Report and Dev/Admin Dashboard lead with **actionable counts** (unassigned, assigned to me, my reports) linking into filtered lists — not a vanity total first.
- **List:** scan title, status, severity (or “untriaged”), scope, assignee, recency, chat count. Filters stay query-string, shareable.
- **Create:** structured fields in reporting order (what broke → evidence URLs → expected/actual → steps → scope). No severity control for QA.
- **Detail:** sticky/workbench header: identity + badges + **role-legal status control**; evidence and lock messaging; history; chat as equal pane on wide screens, stacked on small.
- **Feedback:** toasts for save/status; bell for async; disabled/locked controls explained (why QA cannot edit).
- **Responsive:** sidebar collapses; tables/lists remain structural, not fluid type.

## 7. Constraints and open decisions

- Next.js App Router, Tailwind 4, existing UI kit. WCAG 2.2 AA going forward. EN and TH first-class (layout must survive longer Thai strings).
- Builder must not invent: email notifications, uploads, QA-set severity, new statuses, multi-org.
- **Open:** round-2 intent was assumed (`improve-role-loop`). Confirm or correct below.
- DESIGN.md still missing; `/impeccable document` can capture the world after this brief, or a later build + finish documenter.

## Next command (after confirm)

Do **not** implement from shape. Recommended: `/impeccable document` to record DESIGN.md from code, then a targeted `/impeccable craft` or refine (`layout` / `clarify`) on issue detail + role homes. If the user instead wants a new look, re-run shape as redesign (rejected in round 1).
