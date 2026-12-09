---
# vieclam.cv — design tokens (machine-readable source of truth).
# The live implementation is src/styles/global.css; keep the two in sync.
# Every text/background pair listed here is verified ≥ 4.5:1 (WCAG AA).
name: vieclam-cv
version: 1.1.0
updated: 2026-12-10

colors:
  brand:        "#0E7A5F"   # primary green — links, primary buttons, salary
  brand-hover:  "#0A5F4A"   # hover/active green; dark green text on soft bg
  brand-soft:   "#E6F4EF"   # mint tint — hero band, chips, icon chips
  ink:          "#15201C"   # body text; also the footer background
  muted:        "#5B6B66"   # secondary text
  bg:           "#F7F9F8"   # page background
  card:         "#FFFFFF"   # card / panel background
  border:       "#E3EAE7"   # hairlines (decorative only, never text)
  danger:       "#B3261E"
  danger-soft:  "#FDECEA"
  warning:      "#8A6D00"
  warning-soft: "#FFF7E0"
  apply:        "#B45309"   # ONLY the apply conversion action (see rules)
  apply-hover:  "#96460A"
  footer-link:  "#9FD8C6"   # links on the ink footer
  footer-text:  "#CFE0DA"   # body text on the ink footer

contrast_pairs_verified:
  - { fg: "#FFFFFF", bg: "#0E7A5F", ratio: 5.29, use: "white text on brand buttons" }
  - { fg: "#FFFFFF", bg: "#0A5F4A", ratio: 7.64, use: "white text on brand-hover" }
  - { fg: "#FFFFFF", bg: "#B45309", ratio: 5.02, use: "white text on apply button" }
  - { fg: "#FFFFFF", bg: "#96460A", ratio: 6.61, use: "white text on apply hover" }
  - { fg: "#0E7A5F", bg: "#E6F4EF", ratio: 4.68, use: "eyebrow / icons on hero band" }
  - { fg: "#0A5F4A", bg: "#E6F4EF", ratio: 6.75, use: "chip, pill, badge, step numerals" }
  - { fg: "#0E7A5F", bg: "#F7F9F8", ratio: 5.01, use: "links on page background" }
  - { fg: "#0E7A5F", bg: "#FFFFFF", ratio: 5.29, use: "links / salary on cards" }
  - { fg: "#15201C", bg: "#FFFFFF", ratio: 16.73, use: "body text on cards" }
  - { fg: "#5B6B66", bg: "#FFFFFF", ratio: 5.62, use: "muted text on cards" }
  - { fg: "#5B6B66", bg: "#E6F4EF", ratio: 4.96, use: "muted text on mint / empty panel" }
  - { fg: "#15201C", bg: "#E6F4EF", ratio: 14.78, use: "headings on hero band" }
  - { fg: "#9FD8C6", bg: "#15201C", ratio: 10.45, use: "footer links" }
  - { fg: "#CFE0DA", bg: "#15201C", ratio: 12.21, use: "footer body text" }
  - { fg: "#FFFFFF", bg: "#15201C", ratio: 16.73, use: "footer headings" }

avatar_palette:   # company monogram tints, chosen by hashing the company name
  - { bg: "#E6F4EF", fg: "#0A5F4A", ratio: 6.75 }
  - { bg: "#E9EEF5", fg: "#33506E", ratio: 7.17 }
  - { bg: "#F6EEDF", fg: "#71590F", ratio: 5.80 }
  - { bg: "#F7EAEA", fg: "#8A3A34", ratio: 6.55 }
  - { bg: "#ECEAF6", fg: "#4C3F78", ratio: 7.72 }
  - { bg: "#E4F0F2", fg: "#275E66", ratio: 6.27 }

typography:
  family: "'Be Vietnam Pro', 'Be Vietnam Pro Fallback', system-ui, sans-serif"
  fallback: "metric-matched local Arial (size-adjust 107%) so font swap never shifts layout"
  scale_px: [28, 20, 16, 14, 13]   # h1 / h2+h3 / body / secondary / micro
  weights: [400, 500, 600, 700, 800]
  line_height_body: 1.55

spacing:
  scale_px: [4, 8, 12, 16, 20, 24, 32, 40, 56]
  section_gap: "56px desktop / 40px mobile"
  container: "1120px max, 16px side padding"

radii:
  card: 14px
  control: 10px
  circle: "50% (step numerals only)"

shadow:
  level: "one only — 0 1px 2px rgba(21,32,28,.05), 0 4px 16px rgba(21,32,28,.05)"
  used_on: "search card; nothing glows, nothing stacks shadows"

icons:
  set: "one inline SVG set (src/components/Icon.astro), 24px grid, stroke 2, round caps"
  category_map: "src/lib/category-icons.ts (slug → icon)"

layout_gates:
  tap_targets: "≥ 44px on mobile"
  input_font: "16px (prevents iOS focus zoom)"
  cls: "reserved space for every async/visual element; no size-changing animation; colour/transform-only hovers"
---

# vieclam.cv — design system

The site's material is the job post itself — company names, salaries,
provinces, deadlines — so richness lives in content components and craft
details while the chrome stays quiet. One accent (brand green), one radius
pattern, one shadow level, one typeface (Be Vietnam Pro). This file is the
persistent reference for every future change; `src/styles/global.css`
implements it and the two must stay in sync.

## Hard rules

- **No gradients, glassmorphism, glows, neon, blur blobs, or decorative
  imagery.** No emoji as icons — one inline-SVG set only.
- **No invented content.** Counts come from the database (18 categories,
  63 provinces are taxonomy rows, queried live). No fake jobs, companies,
  statistics, or testimonials. A stats band or top-companies wall stays
  out until real data exists to fill it.
- **Orange is rationed.** The deep burnt orange (`apply`, from the logo's
  ".cv" orange family, darkened until white text passes AA) marks only
  the apply conversion action on the job detail page — the "Ứng tuyển
  ngay" sticky-bar button and the application form's submit. Nothing
  else turns orange, ever.
- **Truthful badges.** Every published job passed manual moderation, so
  cards carry a compact "Đã duyệt" badge. No stronger claim is made.
- **Contrast is computed, not eyeballed.** Every text/background pair in
  use is ≥ 4.5:1; the verified table lives in the front matter above.
- **CLS gates.** Images and logos sit in fixed frames, the font fallback
  is metric-matched, client-rendered blocks reserve their space, and
  hover states change colour only — never geometry.

## Composition

Homepage order follows the proven job-board skeleton: hero search →
category grid → latest jobs → candidate/employer band → provinces →
footer. Section headers share one pattern: small-caps brand eyebrow,
title, optional right-aligned "Xem tất cả" link. Job cards are a single
component everywhere they appear (home, listings, taxonomy, related,
saved), with a salary pill on the title row when a real figure exists
and a deterministic muted monogram tint per company.
