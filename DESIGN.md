---
name: QA Issue Opener
description: Workspace UI. ClickUp-like structure, original palette.
colors:
  bg: "#f3f4f6"
  panel: "#ffffff"
  sidebar: "#f3f4f6"
  ink: "#1e232b"
  muted: "#667085"
  border: "#e4e7ec"
  border-strong: "#d0d5dd"
  primary: "#1d4ed8"
  primary-hover: "#1e40af"
  primary-fg: "#ffffff"
  danger: "#c4354a"
  success: "#1f8a4c"
  focus: "#1d4ed8"
typography:
  page:
    fontFamily: "Inter, Noto Sans Thai, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.35
  section:
    fontSize: "0.8125rem"
    fontWeight: 600
  body:
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
rounded:
  control: "0.375rem"
  chip: "0.25rem"
  panel: "0.5rem"
spacing:
  control-h: "2rem"
  row-y: "0.4rem"
  row-x: "0.75rem"
  rail: "15.25rem"
---

# Design system

Full-bleed workspace. A gray rail, a white content column, and a 44px top bar. One cobalt action color (`#1d4ed8`, lighter in dark) for the primary button and the focus ring. The mark is a flat ink monogram. Status and severity are a tinted chip with a 6px dot and a text label. Color is never the only signal.

## Tokens

Defined on `:root` and `:root[data-theme="dark"]` in `src/app/globals.css`.

- Color: `--bg`, `--panel`, `--sidebar`, `--ink`, `--muted`, `--border`, `--border-strong`, `--primary`, `--danger`, `--success`, `--focus`, `--hover`, `--selected`.
- Status dots: `--mark-open` through `--mark-reopened`, plus severity marks.
- Type: Inter + Noto Sans Thai at 13px. Page title 15px/600. Section 13px/600. Codes use IBM Plex Mono.
- Spacing: `--space-1` through `--space-5`, `--control-h`, `--row-py`, `--row-px`.
- Radius: 6px controls, 4px chips, 8px overlays. The main column is not a floating card.
- Elevation: hairline borders at rest. `--shadow-overlay` on menus. `--shadow-drawer` on the mobile drawer.
- Breakpoints: 640, 768, 1024, 1280.
- Motion: 150ms. `prefers-reduced-motion` collapses transitions.

Density: `data-density="compact"` tightens row padding and control height. Coarse pointers force a 44px control height.

## Components

Buttons, fields, selects, menus, dialogs, and tooltips share `--control-h` and the focus ring. List views are edge-to-edge inside the content column. View switching is an underline tab, not a filled button. Empty, loading, and error states use the same type scale.

## Layout

Desktop rail stays expanded so Thai labels remain readable. Sections are Work, Active Project (when inside a project), Account, and Admin. The left sidebar is the single primary navigation source on desktop—avoid duplicating the same project links in a second horizontal tab bar above every page. Horizontal underline tabs (`var(--primary)` active border) are reserved for view switches and filters inside a page. Below `md`, navigation is a drawer (with the close button inline with the brand header), and the top bar carries the menu button and active project context. Utilities (theme, language, notifications) live in the top bar. Breadcrumbs use crisp chevron separators on detail and create flows.

## Do not

No gradients, glass, rainbow cards, decorative icons, or charts that are not already real counts. Do not add navigation that the product does not have. Do not translate Thai UI copy.
