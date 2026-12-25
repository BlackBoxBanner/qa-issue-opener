# Documentation

This directory holds product specifications, architecture decisions, and implementation logs for **Relay**.

## Structure

- **[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)** — Original QA-focused issue tracker implementation notes (historical reference).
- **[pms/](pms/)** — Full PMS (ticket-to-release) documentation:
  - [pms/PRODUCT.md](pms/PRODUCT.md) — Vision, ticket-to-release workflow, roles (including `MANAGEMENT`), core entities, and scope.
  - [pms/REQUIREMENTS.md](pms/REQUIREMENTS.md) — Functional requirements (`PMS-TKT`, `PMS-BL`, `PMS-TSK`, etc.).
  - [pms/IMPLEMENTATION_PLAN.md](pms/IMPLEMENTATION_PLAN.md) — Phased engineering plan from schema foundation through QA, releases, and chat threads.
  - [pms/PHASE_STATUS.md](pms/PHASE_STATUS.md) — Status tracking across PMS build phases.
  - [pms/BUILD_LOG.md](pms/BUILD_LOG.md) — Append-only log of completed phases.
  - [pms/BUILD_COMPLETE.md](pms/BUILD_COMPLETE.md) — Completion summary for the PMS build.
  - [pms/MULTITASK_BUILD_PROMPT.md](pms/MULTITASK_BUILD_PROMPT.md) — Orchestration prompt used for phased builds.

## Root-level guides

- [../README.md](../README.md) — Setup, stack, scripts, API/MCP overview, and Vercel deployment.
- [../DESIGN.md](../DESIGN.md) — UI tokens, layout, and design system guidance.
- [../AGENTS.md](../AGENTS.md) — Repository conventions and safety rules.
- [../src/README.md](../src/README.md) — Source code layout and architecture.
- [../prisma/README.md](../prisma/README.md) — Schema, migrations, and seeding.
