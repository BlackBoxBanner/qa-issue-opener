# ColorHunt blue–cream theme

**Date:** 2026-10-28
**Status:** Approved + refined for contrast
**Palette:** https://colorhunt.co/palette/96b6c5adc4ceeee0c9f1f0e8

## Goal

Visible 2–3 color system (not monotone pastels): dusty blue brand, warm cream accent, clean cool-white surfaces.

## Role mapping

| Role               | Color                         | Notes                         |
| ------------------ | ----------------------------- | ----------------------------- |
| Page bg            | `#F1F0E8`                     | Light wash only               |
| Surfaces           | cool white + slight `#ADC4CE` | Not full `#EEE0C9` fills      |
| Primary / chrome   | deepened `#96B6C5`            | White/cream fg for contrast   |
| Accent (secondary) | `#EEE0C9`                     | Warm accent, not large panels |
| Borders / soft UI  | `#ADC4CE`                     | Supporting cool gray-blue     |
| Ink                | `#1A2B33`                     | Readable slate                |

## Approach

Token remap in `src/app/globals.css` only.
