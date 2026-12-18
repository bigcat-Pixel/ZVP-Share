# DESIGN.md — ZVP-Share Design System

> Adapted from the [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) specification (Stitch DESIGN.md 9-section architecture), synthesizing **Apple Gallery** spacious white clarity, **Vercel** razor-sharp monochrome geometry, and **Stripe** studio cobalt precision for **ZVP-Share** — the unified community hub for `.zplook` color looks and `.zppose` portrait pose guides.

---

## 1. Visual Theme & Atmosphere

- **Aesthetic Direction**: **Minimalist Gallery Studio** — clean, airy light-first interface built on crisp paper-white cards, cool gallery-gray surfaces, deep obsidian ink typography, and restrained **Studio Cobalt (`#2563eb`)** interactive accents.
- **Philosophy**: Color looks and portrait composition guides are the hero. An uncluttered neutral white gallery lets subtle film color shifts and skin tones breathe with zero color cast from the surrounding UI.
- **Optional Dark Mode**: A clean Slate Dark (`#0b0e14` + `#3b82f6`) theme toggle remains available in the topbar for late-night editing sessions, while Minimalist White is always the signature default.

---

## 2. Color Palette & Roles

### Light Mode (Minimalist Gallery Default)

| Semantic Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `--bg` | `#f7f8fa` | Airy gallery canvas separating pure-white elevated surfaces |
| `--surface` | `#ffffff` | Pure white cards, toolbar, modals, active segmented tabs |
| `--surface-elevated` | `#f1f3f7` | Segmented track, search input fill, neutral pills & chips |
| `--surface-hover` | `#e7ebf2` | Subtle hover fill on neutral controls |
| `--surface-glass` | `rgba(255, 255, 255, 0.84)` | Sticky topbar & floating packager dock (`blur(18px)`) |
| `--border` | `rgba(15, 23, 42, 0.08)` | Default `1px` crisp structural hairline |
| `--border-strong` | `rgba(15, 23, 42, 0.16)` | Hover & focused container edge |
| `--text` | `#0f172a` | Deep obsidian ink for headlines, card titles, primary controls |
| `--text-secondary` | `#475569` | Body descriptions, metadata, secondary labels |
| `--text-muted` | `#7c8799` | Hints, technical captions, placeholders |
| `--cta-bg` | `#111827` | Primary high-contrast Obsidian button background |
| `--accent` | `#2563eb` | **Studio Cobalt** — active filters, focus rings, selected states, links |
| `--accent-soft` | `rgba(37, 99, 235, 0.09)` | Selected pill & badge tint |
| `--accent-border` | `rgba(37, 99, 235, 0.34)` | Selected card & pill border |
| `--ok` | `#059669` | CRC32 verified, RAM-cache safe (`<= 512 KiB`) |
| `--warn` | `#d97706` | Streaming size notice (`> 512 KiB`) |
| `--danger` | `#dc2626` | Validation / CRC error feedback |

### Optional Dark Mode (Slate Studio)

| Semantic Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `--bg` | `#0b0e14` | Neutral cool charcoal canvas |
| `--surface` | `#12161f` | Elevated cards, toolbar, dialogs |
| `--surface-elevated` | `#1a202c` | Inputs, tracks, neutral pills |
| `--surface-glass` | `rgba(18, 22, 31, 0.82)` | Sticky topbar & floating dock |
| `--text` | `#f1f5f9` | Primary clean white ink |
| `--cta-bg` | `#f8fafc` | Inverted clean white primary button |
| `--accent` | `#3b82f6` | Studio Cobalt Light for dark surfaces |

---

## 3. Typography Rules

- **UI Sans Stack**: `"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif` with `font-feature-settings: "cv02", "cv03", "cv04", "cv11"`.
- **Technical Monospace Stack**: `"JetBrains Mono", "SFMono-Regular", ui-monospace, "Cascadia Code", Consolas, monospace` with `font-variant-numeric: tabular-nums`.
- **Type Scale**:
  - Hero Display: `clamp(1.35rem, 2.2vw, 1.75rem)`, weight `700`, tracking `-0.03em`, line-height `1.2`.
  - Modal Heading: `1.125rem`, weight `650`, tracking `-0.02em`.
  - Card Title: `0.95rem`, weight `650`, tracking `-0.015em`.
  - Body / Description: `0.82rem`, weight `400`, line-height `1.52`.
  - Technical Spec / Short-Codes: `0.72rem`, monospace, weight `600`, tabular numbers.

---

## 4. Component Stylings

- **Sticky Frosted White Topbar**: Single-row `62px` header with clean monochrome obsidian brand emblem, centered **Segmented Channel Switcher** (`色彩滤镜` / `人像姿势`) lifting active tab to pure white with a subtle soft shadow, and minimalist icon/text utilities on the right.
- **Filter Pills & Controls**: Soft `999px` pills; inactive pills sit in cool `#f1f3f7`, active pills illuminate in `--accent-soft` + `--accent-border` + crisp Studio Cobalt text.
- **Media Cards (Looks & Poses)**:
  - Pure white `#ffffff` container, `border-radius: 16px`, `1px solid var(--border)`, ultra-soft resting shadow (`0 1px 2px rgba(15, 23, 42, 0.04)`).
  - Hover smoothly elevates (`translateY(-2px)`) with a diffused gallery shadow (`0 12px 28px rgba(15, 23, 42, 0.08)`).
  - **Pose Viewfinder Frame**: Precision matte dark-slate `#141923` optical window inset inside the crisp white card so pure-white (`#FFFFFF`) pose line-art stays razor-sharp against faint 3×3 viewfinder guides.
- **Interactive Compare & Viewfinder Modals**:
  - Pure white `18px` rounded dialog over a light-frosted dimmed backdrop (`rgba(15, 23, 42, 0.45)`, `blur(8px)`).
  - Looks Compare Stage supports direct pointer/touch dragging with a crisp white pill handle (`◄ ►`).
  - Pose Viewfinder Simulator mirrors every in-camera HUD control with Pure White (`#FFFFFF`) as the default line color.
- **Floating Frosted Packager Dock**:
  - Detached white glass pill-dock floating `16px` above the viewport bottom (`border-radius: 16px`, `backdrop-filter: blur(20px)`, diffused gallery shadow).
  - Displays selected count, removable chips (`×`), real-time `<= 512 KiB` RAM-cache meter for `.zppose`, and a high-contrast Obsidian export CTA.

---

## 5. Layout Principles

- **Container**: `min(1260px, 100% - 32px)` centered; fluid media grid (`minmax(282px, 1fr)`, `gap: 16px`).
- **Spacing Rhythm**: Strict `4px` base (`4 / 8 / 12 / 16 / 20 / 24`) with generous whitespace around hero copy, toolbar controls, and card interiors.

---

## 6. Depth & Elevation

- Light-first hierarchy relies on **crisp white cards resting on `#f7f8fa`**, **`1px` slate hairlines**, and **diffused, low-opacity shadows** (`rgba(15, 23, 42, 0.05–0.12)`).
- Ambient top wash is whisper-subtle cool blue-cyan (`<= 6%` opacity) to lend modern editorial freshness without tinting photo previews.

---

## 7. Do's and Don'ts

- **DO** keep photo comparison and pose canvases 100% color-accurate with zero CSS tint filters.
- **DO** pair pure white surfaces with Obsidian primary CTAs and Studio Cobalt interactive highlights — never heavy warm/amber chrome that shifts perceived white balance of color looks.
- **DO** use tabular monospace for binary camera specs (`ZPLOOK01`, `ZPPOS01`, `CRC32`, `KiB`).
- **DON'T** introduce noisy gradients, neon glows, or external font CDNs.

---

## 8. Responsive Behavior

- **`>= 960px` (Desktop)**: 3–4 column gallery grid, single-row topbar with centered channel switcher.
- **`640px – 959px` (Tablet)**: 2-column grid, fluid toolbar wrap.
- **`< 640px` (Mobile)**: 1-column grid, full-width segmented channel switcher, compact floating packager dock with horizontal-scroll selection chips.

---

## 9. Agent Prompt Guide

When extending **ZVP-Share**, preserve this design language:
1. Use semantic CSS tokens in `site/style.css` (`--bg`, `--surface`, `--cta-bg`, `--accent`, `--border`, `--font-mono`).
2. Keep Minimalist Gallery White (`data-theme="light"`) as the default visual identity and maintain 100% client-side, zero-dependency execution.
