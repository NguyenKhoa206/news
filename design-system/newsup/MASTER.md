# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** NewsUp
**Generated:** 2026-12-09 13:47:31
**Category:** News/Media Platform
**Design Dials:** Variance 5/10 (Balanced / Modern) | Motion 4/10 (Standard) | Density 5/10 (Standard)

---

## Global Rules

### Color Palette (Calibrated to NewsUp Brand Identity)

| Role | Hex | CSS Variable | Usage |
|------|-----|--------------|-------|
| Primary Brand | `#32C997` | `--color-accent` | Active nav, category pills, CTA buttons, reading progress bar, section accent bar |
| Primary Hover / Text Accent | `#169C70` | `--color-accent-dark` | Accessible link hover (>= 4.5:1 on white), primary button hover |
| Soft Brand Tint | `#ECFDF6` | `--color-accent-soft` | Subtle hover surfaces, ranked badges (`01`–`04`), category chip backgrounds |
| Page Canvas | `#F6F8FA` | `--color-bg` | Main editorial canvas separating white elevated cards |
| Card / Surface | `#FFFFFF` | `--color-surface` | Article cards, reading canvas, sidebar widgets, modals, header |
| Primary Ink | `#0F172A` | `--color-ink` | Headlines (`H1`–`H3`), dark editorial footer background, primary labels |
| Heading / Secondary Ink | `#1E293B` | `--color-heading` | Article prose body, nav items, secondary buttons |
| Body / Summary | `#334155` | `--color-body` | Card summaries, dropdown links, secondary copy |
| Muted Metadata | `#64748B` | `--color-muted` | Dates, reading time, view counts, breadcrumbs (WCAG AA readable on white) |
| Border Subtle | `#E2E8F0` | `--color-border-subtle` | Card borders, header/topbar dividers, pagination borders |
| Input Border | `#DBE3EC` | `--color-border-input` | Form inputs, textareas, newsletter bar |
| Destructive / Error | `#DC2626` | `--color-destructive` | Validation errors, delete actions, locked status |
| Focus Ring | `#32C997` | `--color-ring` | Visible 2px keyboard focus outline (`outline-offset: 2px`) |

**Color Notes:** NewsUp Emerald Mint (`#32C997` / `#169C70`) + Editorial Deep Slate (`#0F172A` / `#1E293B`) on Crisp Paper (`#F6F8FA` / `#FFFFFF`), ensuring >= 4.5:1 WCAG AA text contrast across all reading surfaces and dark gradient scrims over Hero photography.

### Typography (Vietnamese-First Editorial Pairing)

- **UI & Display Sans (`--font-sans`):** `Be Vietnam Pro` (`400, 500, 600, 700, 800`) — crisp Vietnamese diacritics for navigation, cards, metadata, and display headlines (`letter-spacing: -0.02em`).
- **Long-form Reading Serif (`--font-serif`):** `Source Serif 4` (`400, 600, 700`, normal & italic) — warm editorial readability for `.article-rte` body (`17.5px`, `line-height: 1.82`, `max-width: 74ch`).
- **Mood:** modern Vietnamese newsroom, authoritative, legible, calm, high-trust.
- **Next.js Integration:** Loaded once in `frontend-user/src/app/layout.tsx` via `next/font/google` (`subsets: ["latin", "vietnamese"]`).

### Spacing Variables

*Density: 5/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-newsup-primary {
  background: #32C997;
  color: #FFFFFF;
  height: 42px;
  padding: 0 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 160ms ease, box-shadow 160ms ease;
  cursor: pointer;
}

.btn-newsup-primary:hover {
  background: #169C70;
  box-shadow: 0 4px 12px rgba(50, 201, 151, 0.25);
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  transition: transform 200ms ease, box-shadow 200ms ease;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.newsup-input {
  min-height: 42px;
  padding: 10px 14px;
  border: 1px solid #DBE3EC;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.newsup-input:focus {
  border-color: #32C997;
  outline: none;
  box-shadow: 0 0 0 3px rgba(50, 201, 151, 0.16);
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Minimalism & Swiss Style

**Keywords:** Clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential

**Best For:** Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools

**Key Effects:** Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading

### Page Pattern

**Pattern Name:** Hero-Centric Design

- **Conversion Strategy:** One primary CTA. Let the hero dominate the initial viewport without hiding the next content cue. Use a static hero and non-pulsing CTA when reduced motion is requested; provide video controls. Pause hero media offscreen/hidden and keep the final hero message and CTA static under reduced motion.
- **CTA Placement:** Hero dominant (center/bottom) + Sticky nav CTA
- **Section Order:** Full-bleed Hero (headline + visual) > Single value prop strip > Key benefit or proof > Primary CTA

---

## Motion

**Stagger List** (Standard) — Trigger: load or scroll | Duration: 300-450ms | Easing: `back.out(1.4)`

```js
gsap.from('.grid-item', { opacity: 0, scale: 0.92, y: 16, duration: 0.4, stagger: { each: 0.06, from: 'start', grid: 'auto' }, ease: 'back.out(1.4)' });
```

**Framework notes:** grid: 'auto' lets GSAP infer rows/columns from a CSS grid layout for a natural wave stagger; Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Combine with from: 'center' for a bento-grid layout to draw the eye inward first
- ❌ Don't use back.out on dense data tables; the overshoot reads as sloppy on informational UI
- ⚡ Group DOM writes; avoid interleaving layout reads (getBoundingClientRect) between staggered tweens

---

## Anti-Patterns (Do NOT Use)

- ❌ Cluttered layout
- ❌ Slow loading

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
