# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are QA testers, developers, and admins on one internal ecommerce/ops team. They work production bugs together: QA reports what broke, developers take and ship the fix, admins keep people and workspace settings in order.

## Product Purpose

QA Issue Opener is an internal production issue tracker. It exists so QA and engineering share one role-aware workflow from report through verification, instead of bouncing tickets across tools that do not know this team’s statuses.

Success is a clear, fast handoff: a tester can file a reproducible issue, a developer can pick it up and move it through deploy and QA verification, and both parties stay in the loop without leaving the app.

## Positioning

Role-based production QA workflow for one ecommerce org: scoped areas (backend, storefront, vendor, admin), developer-triaged severity, URL-linked evidence, and per-issue chat with in-app bells — not a generic public bug tracker.

## Operating Context

Authenticated web app. Credentials login. Daily work happens on Issues (list, create, detail + chat), a status Report/Dashboard, personal Settings, and Admin (people + workspace). Statuses used in the team: Backlog, In Progress, Deploy Pending, Ready to Ship, Resolved, Cancel, Re-open. Media is pasted as URLs (Loom, Drive, S3, etc.). Notifications are the in-app bell (polling), not email. UI is English and Thai.

## Capabilities and Constraints

- Roles: `QA`, `DEVELOPER`, `ADMIN` with distinct permissions and status transitions.
- QA creates issues; developers/admins accept, assign, and update status; admins manage users and workspace settings.
- QA may edit their issue only while it is Backlog (`OPEN`) or Re-open (`REOPENED`). After it is in progress, the report is locked for QA.
- Severity (`BLOCKER` / `MAJOR` / `MINOR` / `COSMETIC`) is triaged by developers/admins, not set by QA on create. Severity may be empty until triaged.
- Media is URL-only; no file uploads. Workspace can require at least one media URL.
- Notifications are in-app only (bell + polling). Email, password reset, invites, and SSO are out of scope until explicitly added.
- Auth is username/password (Auth.js credentials). No SSO required.
- Locales: English and Thai are first-class.
- Issue fields include title, description, reproduction steps, expected/actual result, product scope, optional severity, assignee, status history, and chat.
- Organization display name is a workspace setting (`org_name`); default product name is “QA Issue Opener”.
- Stack (existing): Next.js 16 App Router, TypeScript, Tailwind CSS 4, Radix/shadcn-style UI, Auth.js v5, Prisma 7, PostgreSQL, deploy on Vercel.

## Brand Commitments

Product name: **QA Issue Opener**. Voice is operational and plain (task UI, not marketing). Workspace org name is configurable and is not a separate public brand.

## Evidence on Hand

Runnable app with demo accounts (`qa` / `dev` / `admin`). No customer testimonials, press, or marketing claims. Do not fabricate customers, benchmarks, or pricing.

## Product Principles

1. Role truth first — every screen should make the current person’s allowed next action obvious.
2. Evidence over files — reproduction lives in structured fields and URLs, not uploads.
3. Stay in the issue — chat and in-app notifications are the coordination loop.
4. Bilingual operations — English and Thai must remain usable, not translated as an afterthought.
5. One team, one org — design for a single internal ecommerce workspace, not a multi-tenant marketplace.

## Accessibility & Inclusion

Aim for WCAG 2.2 AA going forward. Extra a11y work beyond that was previously out of scope; this is now the product standard. Support both Latin and Thai text in UI copy and layout.
