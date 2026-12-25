---
description: App Router UI, feature components, styling, and i18n patterns
---

# UI & App Router

- Default to Server Components. Add `"use client"` only for state, effects, or browser-only APIs.
- Feature screens live in `src/features/`; reusable primitives in `src/components/ui/`.
- Match existing Tailwind v4 + shadcn-style patterns (`src/components/ui/*`, `DESIGN.md` tokens).
- Keep `src/i18n/messages/en.ts` and `src/i18n/messages/th.ts` in sync; use `useLocale()` / message keys rather than hardcoding single-language UI copy.
- Keep changes scoped; match surrounding naming and `@/` path alias imports.
