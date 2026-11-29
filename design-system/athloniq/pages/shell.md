# Authenticated Shell & Spine Specification (`shell.md`)

> **PROJECT:** AthlonIQ — *"Track and Ledger"* Architecture (UI-10A Phase 1)
> **Scope:** Global authenticated navigation frame (`AppShell`), desktop Spine (`64px`), mobile (`390px`) mast & bottom dock, static track-lane backdrop, and global **`Ask`** coach drawer.
> **Precedence:** Inherits carbon-obsidian palette, offline fonts, icon discipline, and accessibility rules from [`MASTER.md`](../MASTER.md), and governs all authenticated routes.

---

## 1. Navigation Architecture — 5 Primary Destinations

AthlonIQ consolidates top-level navigation to **5 focused athlete destinations**:

| # | Destination | Canonical Route | Icon (`lucide-react`, `strokeWidth={2}`) | Purpose & Legacy Route Compatibility |
|---|---|---|---|---|
| 1 | **Today** | `/today` | `LayoutGrid` / `CalendarCheck2` | Run-of-the-Day chronological ledger (`/` -> `/today`, `/signin` when authed -> `/today`) |
| 2 | **Fuel** | `/fuel` | `Utensils` | Macro tracking, Indian food catalog, meal photo review (`/nutrition` -> `/fuel`) |
| 3 | **Train** | `/train` | `Dumbbell` | Tabbed hub unifying Strength Workouts + Cardio / Sports / future HYROX blocks without expanding top-level nav (`/workouts` -> `/train?tab=strength`, `/activities` -> `/train?tab=sports`) |
| 4 | **Recover** | `/recover` | `Moon` | Morning check-ins, sleep/HRV readiness, strain balance (`/recovery` -> `/recover`) |
| 5 | **Progress** | `/progress` | `TrendingUp` | Body composition trend, 1RM history, multi-sport workload balance |

Secondary views remain cleanly reachable without crowding top-level nav:
- **AI Coach Full History (`/coach`)**: Opened via *"Open full history"* inside the global **`Ask`** drawer or direct URL.
- **Profile & Setup (`/profile`)**: Opened from the bottom **Avatar** account menu (or direct onboarding links like `/profile?step=equipment`).

---

## 2. The Spine — Desktop (`64px` Fixed Left Rail, `md+`)

A calm, fixed `64px`-wide carbon rail anchored to the left edge (`position: fixed` or `sticky top-0 h-dvh`, `w-16`, `#0D0F11` carbon fill with subtle `1px` right hairline `#1E2226` / `rgba(255,255,255,0.07)`):

1. **Top — AlphaWave Crest (`44×44px` hit target)**:
   - Renders the exact **AlphaWave** `48×48` (`rx="12"`) hardware-squircle emblem (`36×36px` visual size inside `44×44px` button/link hit area linking to `/today`), keeping `--color-lime` rounded diamond + `0.78`-opacity `--color-emerald` wave crest (`aria-label="AthlonIQ Today"`).
   - Plays a subtle **once-per-session** `stroke-dashoffset` / crest draw-in intro (`320ms`, `--motion-enter`), skipped immediately when `prefers-reduced-motion: reduce` is active.
2. **Middle — 5 Centered Destination Icons + Gliding Lime Rail**:
   - Vertically centered stack of 5 icon buttons (`min-h-[44px] min-w-[44px]`, `>= 8px` vertical gap).
   - Active state marks `aria-current="page"` and drives a **gliding electric-lime (`#BEF264`) `3px × 24px` left/inner indicator bar** animated strictly via `transform: translateY(...)` (`200ms`, `--motion-ease`).
   - Hovering or keyboard-focusing any Spine icon smoothly reveals a **clean carbon floating label pill** (`#14171A` surface, `1px` `#1E2226` border, `10px` radius, sentence-case destination title) overlaid to the right (`left: calc(100% + 10px)`) with zero layout shift on the main canvas.
3. **Spine Track-Lane Wordmark**:
   - Centered in the vertical breath gap below navigation icons: subtle rotated (`-90deg`) **`AthlonIQ`** wordmark in bold condensed `Barlow Condensed` (mixed case, tight tracking, ultra-low-contrast obsidian-slate `#262B32` / `rgba(255,255,255,0.16)`) so it reads like painted track-lane numbers without competing with active telemetry.
4. **Bottom — Global `Ask` + Athlete Avatar**:
   - **`Ask` Coach Trigger (`44×44px`)**: Clean `MessageSquare` / `Sparkles` icon with optional `"Ask"` micro-caption, opening the slide-over **AI Coach Side Drawer** (`400px` desktop / bottom sheet on mobile) so athletes can ask contextual questions from any route without leaving their log. Includes `"View full history"` link to `/coach`.
   - **Athlete Avatar (`44×44px`)**: Circular obsidian monogram/avatar (`#14171A`, `#1E2226` hairline) opening a clean popover menu containing:
     - Athlete name + **account email** (shown strictly inside the account menu, never permanently exposed in the rail)
     - `Profile & Setup` link (`/profile`)
     - `Sign out` button

---

## 3. Mobile Shell (`390px` Viewport, `< md`)

Zero horizontal overflow (`scrollWidth <= 390`) and thumb-first reachability:

1. **Slim Top Mast (`56px` height)**:
   - Left: AlphaWave `<BrandMark />` (`28×28` / `32×32`) + crisp white bold **`AthlonIQ`** (`Barlow Condensed`, `20px`, mixed case, tight `-0.01em`–`0.015em` tracking — **never** spaced all-caps, **never** neon `IQ`).
   - Right: **`Ask`** icon button (`44×44px`) + **Avatar** button (`44×44px`).
   - **Zero** secondary horizontal pill strips, search bars, or status badges in the header.
2. **Fixed Bottom Dock (`5` Icons)**:
   - Full-width translucent dark dock (`rgba(7,8,9,0.92)` + `backdrop-filter: blur(12px)`, `1px` top hairline) with `padding-bottom: calc(6px + env(safe-area-inset-bottom, 0px))`.
   - Houses the 5 primary destinations (`Today`, `Fuel`, `Train`, `Recover`, `Progress`), each `min-h-[44px]` with `lucide-react` (`18px`, `strokeWidth={2}`), concise `10px` sentence-case label, and crisp top/bottom electric-lime active indicator.

---

## 4. Static Track-Lane Canvas (Authenticated Views — Zero WebGL)

All 8 authenticated views render strictly on pure CSS/SVG — **zero WebGL canvases**:
- **Base Color**: `#070809` (`--color-bg`).
- **Radial Atmospheric Depth**: Soft `5.5%` electric-lime top-left wash and `4.5%` emerald bottom-right wash.
- **Static Track-Lane SVG Arcs (`< 4.5%` opacity)**: 3–4 concentric/sweeping stadium curve SVG strokes (`stroke="currentColor"`, `stroke-width="1"`, `aria-hidden="true"`, `pointer-events: none`) subtly curving along the upper-right / lower canvas perimeter at `0.03–0.042` opacity so the workspace evokes an athletic track without visual clutter.
- **Fine Surface Grain**: Tiled `--bg-grain` fractalNoise overlay (`120×120`).

---

## 5. Permanent Chrome & Copy Removals

The following legacy elements are permanently retired from the authenticated shell:
- ❌ `"Cloud synced"` green status pill (sync state stays invisible during healthy sync; shows quiet indicator **only** when offline, pending sync, or failed with Retry).
- ❌ `"Coach ONLINE"` / `"Synced"` footer widgets.
- ❌ Permanent sidebar `Readiness State` mini-card and uppercase sidebar group labels (`OVERVIEW`, `TRAINING & FUEL`, `RECOVERY & INSIGHTS`, `ACCOUNT`).
- ❌ Athlete email visible beneath username in the persistent navigation rail.
- ❌ Internal jargon: `"Row-Level Security"`, `"8 TYPED TOOLS"`, `"Deterministic"`, `"Engine"`, `"OS"` (exception: intentional plain user actions like `"Sync failed"` retry).
- ❌ Any emojis used as UI icons.
