---
name: verify-change
description: >-
  Run the project's verification suite (unit tests, component tests, TypeScript
  check, ESLint, and i18n parity check) before marking a code change complete.
---

# Verify Change

Run these checks from the repository root after completing edits:

1. **Tests** (required for behavior changes):
   ```bash
   npm test
   ```
   Runs Node's test runner (`src/lib/**/*.test.ts`) and Vitest (`vitest run`).
2. **TypeScript**:
   ```bash
   npm run typecheck
   ```
3. **Lint** (especially when touching multiple files or React components):
   ```bash
   npm run lint
   ```
4. **i18n Parity** (if any UI strings were added or changed):
   Confirm both `src/i18n/messages/en.ts` and `src/i18n/messages/th.ts` have matching keys.
5. **Report**:
   State the exact commands run and their observed pass/fail results.
