---
# vieclam.cv — design tokens (machine-readable source of truth).
# The live implementation is src/styles/global.css; keep the two in sync.
# Every text/background pair listed here is verified ≥ 4.5:1 (WCAG AA).
name: vieclam-cv
version: 1.3.0
updated: 2026-12-10

colors:
  brand:        "#0E7A5F"   # primary green — links, primary buttons, salary
  brand-hover:  "#0A5F4A"   # hover/active green; dark green text on soft bg
  brand-soft:   "#E6F4EF"   # mint tint — chips, icon chips, candidate panel
  hero-gradient: "#032A1F → #07503C → #0A6B4E"   # homepage hero ONLY (founder mockup); lightest stop caps text contrast
  panel-deep:   "#07503C"   # employer panel solid (gradient stays in the hero)
  bright:       "#34D399"   # employer CTA + step discs, always with deep text #04382A
  bright-hover: "#2EBD85"
  ink:          "#15201C"   # body text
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
  footer-bg:    "#04231B"   # very dark green footer
  footer-link:  "#9FD8C6"   # links on the footer
  footer-text:  "#CFE0DA"   # body text on the footer

contrast_pairs_verified:
  - { fg: "#FFFFFF", bg: "#0E7A5F", ratio: 5.29, use: "white text on brand buttons" }
  - { fg: "#FFFFFF", bg: "#0A5F4A", ratio: 7.64, use: "white text on brand-hover" }
  - { fg: "#FFFFFF", bg: "#B45309", ratio: 5.02, use: "white text on apply button" }
  - { fg: "#FFFFFF", bg: "#96460A", ratio: 6.61, use: "white text on apply hover" }
  - { fg: "#0E7A5F", bg: "#E6F4EF", ratio: 4.68, use: "eyebrow / icons on mint surfaces" }
  - { fg: "#0A5F4A", bg: "#E6F4EF", ratio: 6.75, use: "chip, badge, step numerals on mint" }
  - { fg: "#0E7A5F", bg: "#F7F9F8", ratio: 5.01, use: "links on page background" }
  - { fg: "#0E7A5F", bg: "#FFFFFF", ratio: 5.29, use: "links / salary on cards" }
  - { fg: "#15201C", bg: "#FFFFFF", ratio: 16.73, use: "body text on cards" }
  - { fg: "#5B6B66", bg: "#FFFFFF", ratio: 5.62, use: "muted text on cards" }
  - { fg: "#5B6B66", bg: "#E6F4EF", ratio: 4.96, use: "muted text on mint / empty panel" }
  - { fg: "#15201C", bg: "#E6F4EF", ratio: 14.78, use: "headings on mint surfaces" }
  - { fg: "#FFFFFF", bg: "#0A6B4E", ratio: 6.51, use: "hero headline on the lightest gradient stop" }
  - { fg: "#FFFFFF", bg: "#07503C", ratio: 9.45, use: "hero text mid-gradient; employer-panel headings" }
  - { fg: "#E6F4EF", bg: "#0A6B4E", ratio: 5.75, use: "hero subcopy on the lightest gradient stop" }
  - { fg: "#FFFFFF", bg: "#227A60", ratio: 5.22, use: "stat-chip numbers (white 10% overlay over the lightest stop)" }
  - { fg: "#E6F4EF", bg: "#227A60", ratio: 4.61, use: "stat-chip labels (same blend)" }
  - { fg: "#CFE0DA", bg: "#07503C", ratio: 6.90, use: "employer-panel step text" }
  - { fg: "#E6F4EF", bg: "#07503C", ratio: 8.35, use: "employer-panel eyebrow" }
  - { fg: "#04382A", bg: "#34D399", ratio: 6.81, use: "employer CTA text and step numerals on bright green" }
  - { fg: "#04382A", bg: "#2EBD85", ratio: 5.44, use: "employer CTA hover" }
  - { fg: "#9FD8C6", bg: "#04231B", ratio: 10.39, use: "footer links" }
  - { fg: "#CFE0DA", bg: "#04231B", ratio: 12.15, use: "footer body text" }
  - { fg: "#FFFFFF", bg: "#04231B", ratio: 16.65, use: "footer headings" }

avatar_palette:   # vivid monogram solids, white letter, chosen by hashing the company name
  - { bg: "#2563EB", fg: "#FFFFFF", ratio: 5.17 }
  - { bg: "#C2410C", fg: "#FFFFFF", ratio: 5.18 }
  - { bg: "#7C3AED", fg: "#FFFFFF", ratio: 5.70 }
  - { bg: "#DC2626", fg: "#FFFFFF", ratio: 4.83 }
  - { bg: "#DB2777", fg: "#FFFFFF", ratio: 4.60 }
  - { bg: "#0F766E", fg: "#FFFFFF", ratio: 5.47 }
  - { bg: "#B45309", fg: "#FFFFFF", ratio: 5.02 }
  - { bg: "#0E7A5F", fg: "#FFFFFF", ratio: 5.29 }

typography:
  family: "'Be Vietnam Pro', 'Be Vietnam Pro Fallback', system-ui, sans-serif"
  fallback: "metric-matched local Arial (size-adjust 107%) so font swap never shifts layout"
  scale_px: [28, 20, 16, 14, 13]   # h1 / h2+h3 / body / secondary / micro
  hero_headline: "38px extrabold (800) desktop / 30px mobile, line-height 1.2"
  card_title: "17px semibold (600), line-height 1.35 — job cards only"
  stat_number: "20px extrabold (800) — hero stat chips"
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

- **One gradient, hero only.** The homepage hero carries a deep-green
  linear gradient (`#032A1F → #07503C → #0A6B4E`, capped so white text
  keeps ≥ 4.5:1 on the lightest stop) with a subtle grid texture —
  the founder's approved reference mockup. Everywhere else: no
  gradients, glassmorphism, glows, neon, blur blobs, or decorative
  imagery. No emoji as icons — one inline-SVG set only.
- **No invented content.** Counts come from the database (18 categories,
  63 provinces are taxonomy rows, queried live). No fake jobs, companies,
  statistics, or testimonials. The hero stat chips (published jobs,
  distinct companies with published jobs, 100% hand-moderated) render
  only from live queries and the moderation fact. A top-companies wall
  stays out until real data exists to fill it.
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

Homepage order follows the proven job-board skeleton: hero → search
card → quick chips → category grid → latest jobs → steps band →
provinces → footer. The header centres its nav and ends in a solid
green pill CTA. Section headers on the homepage use a plain title +
grey subcopy (other pages keep the eyebrow pattern). Job cards are a
single component everywhere they appear (home, listings, taxonomy,
related, saved): vivid monogram avatar, title, company line with the
"Đã duyệt" marker, a green semibold salary line (plain muted text for
"Thỏa thuận"), and a meta row of employment type · relative time ·
location.

## Hero treatment (founder reference mockup)

The hero is the site's one rich surface: deep-green gradient with a
subtle grid texture, a pill eyebrow, a two-line extrabold headline,
and three translucent stat chips staggered on the right (live counts
only — see the no-invented-content rule). The white search card
overlaps the hero's bottom edge by 56px of static layout (the hero's
bottom padding reserves the space, so nothing shifts). The employer
panel of the steps band uses the solid `#07503C` with a bright-green
CTA (`#34D399` with `#04382A` text); the candidate panel is pale
brand-soft. The footer is very dark green `#04231B` with the logo on a
white chip. No other element may adopt the gradient, the bright CTA,
or the footer green without updating this file.
