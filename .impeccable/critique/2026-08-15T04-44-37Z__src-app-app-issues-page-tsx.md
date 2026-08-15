---
target: Issues list
total_score: 19
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 3
p2_count: 2
timestamp: 2026-08-15T04-44-37Z
slug: src-app-app-issues-page-tsx
---
Method: dual-agent (A: 7bec0822-6060-44d8-9dd4-23f3373d82c2 · B: 521d839d-fc21-4c54-9b81-df6872bc0426)

Target: Issues list (`src/app/(app)/issues/page.tsx`), Operate mode. Live sessions: QA `best`, developer `aun`.

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Filter navigation replaces the page with a skeleton; hydration error on `IssuesListClient` |
| 2 | Match System / Real World | 3 | Workflow language fits; Cancel chip reads like an action; header “best QA” |
| 3 | User Control and Freedom | 2 | First-row chips are mutually exclusive; empty filter has no obvious clear |
| 4 | Consistency and Standards | 2 | QA has two New issue CTAs; developer has none; duplicate Primary nav |
| 5 | Error Prevention | 2 | 10 lookalike chips; Assigned to me hides unassigned work |
| 6 | Recognition Rather Than Recall | 2 | Filters have no counts; no search; no severity on the index |
| 7 | Flexibility and Efficiency | 1 | No search, sort, bulk, shortcuts, or saved views |
| 8 | Aesthetic and Minimalist Design | 2 | 14 equal-weight chips; Thai titles truncate |
| 9 | Error Recovery | 2 | Empty copy does not name the filter or offer a next step |
| 10 | Help and Documentation | 1 | Subtitle only; no status/severity tooltips |
| **Total** | | **19/40** | **Poor** |

## Design Specificity Verdict

**LLM assessment:** Category-interchangeable shadcn ticket table with product-specific labels (Backlog → Re-open, Backend/Storefront/Vendor/Admin, Not set severity, EN+TH, role-split chrome). Missing: fire hierarchy, evidence on the row, and a role next-move on the list.

**Deterministic scan:** CLI `detect.mjs` on `src/app/(app)/issues`, `src/components`, and `src/app/(app)` exited 0 with **zero static findings**. Runtime overlays (inject succeeded, live server 8400 stopped): list `text-overflow` + `nested-cards`; page-level `overused-font` (Geist 100%) and `layout-transition` on BODY every view; `/issues/new` six `undersized-ui-text` (10px “Required”); developer detail `tiny-text` 11px captions. False positives: truncate is intentional; nested-cards hit a `hidden` table header; overused-font/layout-transition are page-level repeats.

**Visual overlays:** Injection succeeded. Overlays were visible in the **[Human]** tab highlighting those runtime hits. No overlay claimed without inject.

## Overall Impression

The shell knows the team (roles, statuses, scopes, bilingual). The list does not. Biggest opportunity: make the role’s next action the loudest object, and demote the 14-chip filter wall.

## What's Working

1. Role chrome is real: QA gets New issue / My issues; developer gets Assigned to me and no create.
2. Workflow and ecommerce scopes are first-class, not generic labels.
3. Thai and English share one row without a second layout.

## Priority Issues

**[P1] Filter wall (14–15 equal chips)**
- **Why:** Ownership and seven statuses share one row with no counts; scan cost is high.
- **Fix:** Group ownership vs status; default to live statuses; hide Resolved/Cancel/Re-open; show counts.
- **Suggested command:** `/impeccable distill`

**[P1] List does not show the role’s next action**
- **Why:** Developer unassigned Backlog has no Take/Triage; QA create is duplicated in nav + header.
- **Fix:** One primary CTA per role on the row/header (QA: New issue once; Dev: Take / Set severity).
- **Suggested command:** `/impeccable clarify`

**[P1] Empty and loading are operate dead zones**
- **Why:** Empty is “No issues match this filter.” Loading replaces filters with a skeleton.
- **Fix:** Keep filter chrome; name the active filter; CTA to All or New issue.
- **Suggested command:** `/impeccable onboard`

**[P2] No search / severity / evidence on the index**
- **Why:** Production fire is a truncated Thai string; Not set is a gray badge; media never appears. Detector confirmed 225px title overflow.
- **Fix:** Search; severity as scan signal; media/count cue; wrap or two-line titles.
- **Suggested command:** `/impeccable layout`

**[P2] A11y, hydration, and undersized type**
- **Why:** Duplicate Primary nav; chips lack aria-current; hydration on IssuesListClient; 10px Required / 11px captions.
- **Fix:** One landmark; aria-current; fix hydration; raise functional text ≥12px.
- **Suggested command:** `/impeccable audit`

## Persona Red Flags

**Alex:** No search, shortcuts, bulk, or sort. Assigned to me with 0 items hides unassigned fire.

**Sam:** Two Primary landmarks; filter chips undifferentiated; pastel status/severity; hydration overlay competes with the list.

**QA on a production fire (`best`):** New issue is findable twice; list still leads with filter instructions; title truncates the bug; Not set looks like a failed field.

**Developer (`aun`):** Shell is correct; list never says take Unassigned Backlog. Assigned to me empty while work sits Unassigned.

## Minor Observations

- Tab title is only “QA Issue Opener”, not Issues.
- Disabled Previous/Next are faded spans, not buttons.
- Header TH reads as current language, not “switch to Thai”.
- Loading copy hardcoded English.

## Questions to Consider

- If the job is take unassigned Vendor Backlog, why is the primary event a filter strip?
- Should New issue exist twice for QA and Take issue zero times for developers?
- What if Not set and Unassigned were the loudest objects?
