---
name: QA Issue Opener
description: Cool violet ops console for role-aware production issue work.
colors:
  bg: "oklch(1 0 0)"
  surface: "oklch(0.97 0.008 270)"
  surface-raised: "oklch(1 0 0)"
  ink: "oklch(0.18 0.025 270)"
  muted: "oklch(0.38 0.025 270)"
  border: "oklch(0.88 0.012 270)"
  border-strong: "oklch(0.75 0.02 270)"
  primary: "oklch(0.34 0.13 270)"
  primary-hover: "oklch(0.28 0.13 270)"
  primary-fg: "oklch(0.99 0 0)"
  accent: "oklch(0.45 0.11 195)"
  danger: "oklch(0.5 0.19 25)"
  danger-soft: "oklch(0.96 0.02 25)"
  success: "oklch(0.45 0.12 155)"
  success-soft: "oklch(0.96 0.03 155)"
  focus: "oklch(0.5 0.14 270)"
  sidebar: "oklch(0.975 0.01 270)"
  hover: "oklch(0.95 0.01 270)"
  selected: "oklch(0.94 0.025 270)"
  unread: "oklch(0.96 0.02 240)"
  warning-soft: "oklch(0.95 0.03 85)"
  warning-ink: "oklch(0.45 0.08 75)"
  login-glow: "oklch(0.92 0.03 250)"
typography:
  display:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  title:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.025em"
  mono:
    fontFamily: "var(--font-geist-mono), ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.75rem"
  full: "9999px"
spacing:
  row-y: "0.75rem"
  row-x: "1rem"
  compact-row-y: "0.5rem"
  compact-row-x: "0.75rem"
  control-h: "2.5rem"
  compact-control-h: "2.25rem"
  coarse-control-h: "2.75rem"
  page-x: "1rem"
  page-y: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-fg}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.875rem"
    height: "{spacing.control-h}"
    typography: "{typography.body}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.primary-fg}"
  button-outline:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.875rem"
    height: "{spacing.control-h}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "{spacing.control-h}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    height: "{spacing.control-h}"
  input:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.75rem"
    height: "{spacing.control-h}"
  card:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "1.25rem"
  chip:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.muted}"
    rounded: "{rounded.sm}"
    padding: "0.125rem 0.5rem"
    typography: "{typography.label}"
  nav-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-fg}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.75rem"
---

# Design System: QA Issue Opener

## Overview

**Creative North Star: "The Cool Office Console"**

This is an internal ops desk under cool office LEDs: trustworthy, dense, and bilingual. Personality lives in violet-tinted neutrals, a single deep-violet action color, Geist’s technical sans, and hairline borders — not in illustration, marketing type, or decorative chrome. Light and dark are first-class; density (comfortable vs compact) is a user preference, not a separate brand.

The system is Operate-mode UI. Surfaces stack as raised paper on a cool wash. Controls share one height token. Status, severity, and scope speak through small tinted chips, while primary violet is reserved for the current allowed action (nav current, submit, selected scope tile). Motion is short (150–200ms ease-out) and honors `prefers-reduced-motion`. Confirmed visual rejections: generic public bug-tracker chrome, marketing voice, replacing Geist or the violet hue family without an explicit redesign.

**Key Characteristics:**

- Cool violet neutrals (hue ~270) on every structural surface
- Geist Sans + Geist Mono; no display serif
- Hairline borders + tonal layers; shadows only for overlays and rest cards
- Shared control height (`--control-h`) with compact and coarse overrides
- Light/dark via `data-theme` on `<html>`, not `prefers-color-scheme` class
- English and Thai as equal layout citizens (truncate, wrap, 16px inputs on small screens)

## Colors

A cool-violet office palette: one primary action hue, one teal accent for secondary metrics, semantic danger/success/warning, and a full dark remapping of the same tokens.

### Primary

- **Deep Console Violet** (`{colors.primary}`): filled buttons, active nav, logo bug tile, selected filter chips, progress fills that mean “this is the current action.” Hover darkens to `{colors.primary-hover}`. Foreground on primary is `{colors.primary-fg}`. Dark theme inverts to a lighter violet so the same roles stay readable.
- **Focus Violet** (`{colors.focus}`): 2px focus rings on buttons, inputs, and selects. Do not substitute a generic blue ring.

### Secondary

- **Ops Teal** (`{colors.accent}`): secondary emphasis — settings kicker lines, secondary dashboard bars, non-primary counts. Never compete with primary on the same control.

### Tertiary

- **Signal Rose** (`{colors.danger}` / `{colors.danger-soft}`): errors, required tags, destructive zones.
- **Signal Green** (`{colors.success}` / `{colors.success-soft}`): active/user-on states.
- **Signal Amber ink** (`{colors.warning-ink}` on `{colors.warning-soft}`): caution tints when needed.

Status, severity, and scope chips additionally use Tailwind tint recipes (sky / amber / orange / indigo / emerald / rose / violet / cyan at 15% fill). Those are semantic labels, not a second brand palette — do not promote them into page backgrounds or primary buttons.

### Neutral

- **Office Paper** (`{colors.bg}`): page canvas.
- **Cool Wash** (`{colors.surface}`): table headers, inset wells, pulse skeletons, segmented-control tracks.
- **Raised Paper** (`{colors.surface-raised}`): cards, sidebar, header mix, fields, chat pane.
- **Console Ink** (`{colors.ink}`): titles, body, labels.
- **Quiet Ink** (`{colors.muted}`): hints, timestamps, inactive nav, placeholders.
- **Hairline** (`{colors.border}`) and **Field Stroke** (`{colors.border-strong}`): cards vs inputs.
- **Hover Veil** (`{colors.hover}`), **Selected Veil** (`{colors.selected}`), **Unread Veil** (`{colors.unread}`).
- **Login Glow** (`{colors.login-glow}`): radial wash behind the unauthenticated card only.

Dark theme reassigns the same CSS variables (`:root[data-theme="dark"]`); do not invent a second hex set in components.

**The Cool Hue Rule.** Structural color stays on hue ~270. Warmth is reserved for semantic chips and danger — never for page chrome.

**The Scarce Violet Rule.** Filled primary occupies a small fraction of any screen: the allowed next action, current nav, or a logo mark. Everything else is ink, mute, and hairline.

## Typography

**Display Font:** Geist Sans (`--font-geist-sans`, fallbacks `ui-sans-serif, system-ui, sans-serif`)
**Body Font:** Geist Sans (same stack)
**Label/Mono Font:** Geist Mono (`--font-geist-mono`) for codes and technical literals

**Character:** Technical, even, slightly cool. Tight tracking on page titles. Role labels and required/optional tags go small, uppercase, wide tracking — operational, not editorial.

### Hierarchy

- **Display** (600, 1.5rem / `sm:text-2xl`, tracking-tight): page titles (Report, Issues, Settings). There is no marketing hero size.
- **Headline** (600, 1.25rem / `text-xl`): login card title, compact page titles.
- **Title** (600, 1rem / `text-base`): card titles, section heads, issue titles in lists.
- **Body** (400, 0.875rem / `text-sm`; fields `text-base` below 768px): copy, table cells, buttons. Thai strings wrap; titles `break-words` in lists.
- **Label** (500, 0.75rem–11px, uppercase + wide tracking on role/kicker): form labels stay sentence-case `text-sm font-medium`; meta labels are the uppercase 11px mute style.
- **Mono** (400, 0.75rem): setting keys, codes.

**The One Family Rule.** Geist Sans for UI; Geist Mono for literals. Do not introduce a serif, a second sans, or display italics.

## Layout

Authenticated chrome is a sticky 3.5rem header (safe-area padded) over a `max-w-6xl` grid: 200–220px sidebar + fluid main from `md` up. Horizontal padding is 0.75rem (`px-3`) then 1rem (`sm:px-4`). Vertical page rhythm is 1–1.5rem. Sidebar is a raised, rounded-xl island on desktop; a left drawer (`min(18rem, 85vw)`) on small screens with a `bg-black/40` scrim.

Density tokens: comfortable `--row-py: 0.75rem`, `--row-px: 1rem`, `--control-h: 2.5rem`; compact `--row-py: 0.5rem`, `--row-px: 0.75rem`, `--control-h: 2.25rem`. Coarse pointers force `--control-h: 2.75rem` even in compact. Login is a centered `max-w-md` card on a radial glow, not the app grid.

Loading uses `PageLoading` pulse bars inside the same bordered rounded-xl shells — not a lone centered spinner.

**The Shared Height Rule.** Interactive controls share `--control-h`. Do not mix arbitrary 36/40/44px buttons on the same toolbar.

## Elevation & Depth

Default depth is tonal: cool wash vs raised paper vs selected veil, separated by hairline borders. Cards rest with Tailwind `shadow-sm`. Overlays (select menus, notification panel) use `shadow-lg`. The mobile nav drawer uses `shadow-xl`. Sticky header and sticky admin save bar mix raised paper at ~90–92% with backdrop blur. Login uses a radial glow, not a drop shadow, for atmosphere.

### Shadow Vocabulary

- **Rest card** (`shadow-sm`): cards, segmented selected pills, small toggles.
- **Overlay** (`shadow-lg`): select content, notification popover.
- **Drawer** (`shadow-xl`): mobile side nav.
- **Admin sticky save** (`0 -8px 24px oklch(0.2 0.02 270 / 0.2)`): bottom bar only.

**The Flat-By-Default Rule.** At rest, structure comes from border + surface tokens. Shadows are for floating layers and a whisper under cards — never a heavy drop under every row.

## Shapes

Corners are consistently slightly rounded, never pill except true toggles and progress tracks.

- Controls, badges, buttons: `rounded-md` (0.375rem)
- Select menus, inner tiles: `rounded-lg` (0.5rem)
- Cards, sidebar, chat pane, logo tile, loading shells: `rounded-xl` (0.75rem)
- Theme/density segmented thumbs: raised `rounded-lg` inside a `rounded-lg` track
- Switch knobs and chat “mine” bubbles stay radius-md / full only where already implemented (progress bars `rounded-full`)

Borders are 1px `{colors.border}` on containers and `{colors.border-strong}` on fields. Dashed strong border appears only on “add another” wells.

**The Soft Desk Rule.** Prefer 6–12px radii. No sharp editorial squares; no oversized squircle marketing cards.

## Components

### Buttons

Quiet, filled only when they are the next action.

- **Shape:** `rounded-md` (0.375rem); height `{spacing.control-h}`; `text-sm font-medium`; 150ms ease-out.
- **Primary:** `{colors.primary}` on `{colors.primary-fg}`; hover `{colors.primary-hover}`.
- **Outline / Secondary:** raised or wash fill + border; ink text.
- **Ghost:** ink on transparent; hover wash.
- **Danger:** `{colors.danger}` with white text.
- **Focus:** 2px `{colors.focus}` ring + 2px offset.
- **Disabled:** 50% opacity, no pointer.

### Chips

Status, severity, and scope are `text-xs font-medium` `rounded-md` badges with 15% tint fills (see Colors). Unset severity and closed/cosmetic/other use `{colors.hover}` + `{colors.muted}`. Filter chips that *are* the current query use primary fill like nav.

### Cards / Containers

- **Corner Style:** `rounded-xl` (0.75rem)
- **Background:** `{colors.surface-raised}`
- **Shadow Strategy:** `shadow-sm` at rest
- **Border:** 1px `{colors.border}`
- **Internal Padding:** header `p-5 pb-3`; content `p-5 pt-2`; many app sections use `p-4 sm:p-5` with `divide-y`

### Inputs / Fields

- **Style:** `rounded-md`, `{colors.border-strong}` stroke, raised fill, `px-3`, height `{spacing.control-h}`; text `base` on small screens, `sm` from 640px.
- **Focus:** 2px `{colors.focus}` ring, no extra glow.
- **Placeholder / disabled:** muted / 50% opacity.
- **Labels:** `text-sm font-medium` ink; required = uppercase 10px tag on `{colors.danger-soft}`.
- **Textarea:** same stroke language; `min-h-[88px]`.
- **Select:** same trigger as input; menu `rounded-lg` + `shadow-lg`; highlighted `{colors.hover}`; checked `{colors.selected}`; checkmark `{colors.primary}`.

### Navigation

Sticky frosted header: org mark is an 8×8 `rounded-lg` primary tile with a bug icon. Desktop sidebar is a raised island; current item is primary fill + primary-fg; idle is muted, hover wash. Nested admin links sit on a left hairline. Role is 11px uppercase muted under the name. Bell + appearance + locale stay in the header.

### Chat pane (signature)

Equal workbench pane: `rounded-xl` bordered raised shell, `min-h-[18rem]` / `min(28rem, 100dvh-12rem)`. Own messages: primary fill + primary-fg. Others: `{colors.surface}` + ink. Composer sits on a top hairline of the footer.

### Login (signature)

Centered card on `radial-gradient(ellipse at top, login-glow, bg, surface)`. Primary bug tile `rounded-xl` 11×11. Full-width primary submit.

## Do's and Don'ts

### Do:

- **Do** bind color through CSS variables (`var(--primary)`, `var(--ink)`, …) so light/dark stay one implementation.
- **Do** keep page titles Geist 600, `text-xl sm:text-2xl`, tracking-tight.
- **Do** use `PageLoading` skeleton shells for route loading.
- **Do** leave 16px computed font on text fields below 768px (iOS zoom guard).
- **Do** let Thai wrap (`break-words`, `min-w-0`) instead of shrinking type to fit.

### Don't:

- **Don't** introduce a second brand hue for chrome or a serif display face.
- **Don't** put severity or marketing gradients on the app shell.
- **Don't** use a centered spinner as the only loading pattern.
- **Don't** set QA-facing severity controls or upload dropzones as visual patterns — product forbids those features.
- **Don't** theme via Tailwind `dark:` class on `<html>`; the switch is `data-theme`.
