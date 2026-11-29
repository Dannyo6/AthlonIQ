# Today Page Specification — Run-of-the-Day Ledger (`today.md`)

> **PROJECT:** AthlonIQ — *"Track and Ledger"* Redesign (UI-10A Phase 1)
> **Scope:** `/today` Run-of-the-Day Ledger (`web/src/features/dashboard/`), governed by [`shell.md`](shell.md) for persistent navigation chrome and [`MASTER.md`](../MASTER.md) for locked carbon-obsidian tokens, typography, and motion.
> **Precedence:** UI-10A replaces the prior multi-card bento grid on `/today` with a single calm chronological training & fuel ledger.

---

## 1. Editorial Layout & Grid Rhythm

| Viewport | Container & Columns | Surface Philosophy |
|---|---|---|
| **Desktop (`1440px`)** | Centered workspace (`max-w-[1120px]`) beside the `64px` Spine; `2`-column split below Header/Hero Strip (`minmax(0, 1fr)` main timeline + `320px`–`340px` right rail separated by a `1px` vertical hairline `#1E2226` or `40px` whitespace) | Hairline dividers (`1px solid rgba(255,255,255,0.07)`) and generous whitespace (`24–32px` gaps); **at most one raised surface (`#0D0F11`) per screen**; zero cards inside cards; `10–12px` corners |
| **Mobile (`390px`)** | Single-column zero-overflow flow (`px-4`, `pb-24` clearing bottom dock) below `56px` slim mast | Hero Strip compacts gracefully to clean stacked/2-up hairline cells; Right Rail (`This week` + weight trend) stacks below the vertical timeline |

---

## 2. Above-the-Fold Anatomy (`Header` + `Hero Strip`)

1. **Page Header**:
   - Subtle date eyebrow in sentence case: e.g. `Sunday, Nov 29` (`13px`, `#94A3B8`, `font-medium`, zero uppercase monospace clutter).
   - Hero greeting in bold white `Barlow Condensed` (`32px–38px`, `.font-display`, `letter-spacing: 0.015em`): e.g. `Good afternoon, Danny` (falling back to `Good afternoon` cleanly when profile name is unset — never `"null"`).
   - Optional quiet inline notice **only** when onboarding/equipment is incomplete (`Finish profile setup` / `Confirm gym equipment` with single link to `/profile`, rendered as a clean hairline strip rather than a glowing box).
2. **Hero Strip (`1`-row Hairline-Divided Telemetry Bar)**:
   - Framed between crisp `1px` top and bottom hairline dividers (`border-y border-white/[0.08]`), split into **3 calm segments** (`grid-cols-1 sm:grid-cols-3` with vertical hairline separators on `sm+`):
     - **Readiness**:
       - Label: `Readiness` (sentence case, `#94A3B8`).
       - Value: Large `Barlow Condensed` `tabular-nums` score (`88` with subtle `/ 100`) when logged, OR `—` + clean inline electric-lime `Check in` button/link (`min-h-[44px]`) when unlogged (never fabricated).
     - **Fuel**:
       - Label: `Fuel` + quiet right-aligned `<ProvenanceDot />` tap-for-details button when calorie/macro targets are estimated/set.
       - Readout: `0 / 2,622 kcal · 0 / 110 g` (`tabular-nums`, neutral white numerals + slate unit/target), OR quiet `"Set calorie target"` link to `/profile` when target is `null`.
       - Track: One crisp segmented horizontal progress bar (`6px` height, `#0A0B0D` recessed track, electric-lime `#BEF264` energy segment + emerald `#10B981` protein tick/segment).
     - **Next**:
       - Label: `Up next`.
       - Value: Concise next chronological item (e.g. `Next: Gym — Upper A`, `Next: Check-in`, or `All steps logged`), paired with a quiet quick jump arrow.

---

## 3. Main Column — Vertical Daily Timeline (The Ledger)

Chronological checkpoints running down a continuous **`1px` vertical track line** (`rgba(255,255,255,0.09)`), anchored on the left by `20px` circular status nodes:

1. **Checkpoint States (Semantic & Restraint)**:
   - **Active / First Unfinished Checkpoint (Highlight)**:
     - Track node: Solid electric-lime ring/dot (`#BEF264`) with soft focal halo.
     - Surface: The screen's **single raised container** (`#0D0F11` carbon surface, `12px` radius, `1px` `#BEF264/35` hairline, subtle inner sheen) OR crisp elevated row carrying **the view's primary lime CTA button** (`min-h-[44px]`, `10px` radius, dark text on `#BEF264`).
     - Supports immediate inline logging (e.g. quick Sleep / Quality / Soreness / Fatigue check-in fields right inside the active checkpoint) or opening a clean bottom/side sheet.
   - **Completed Checkpoint**:
     - Track node: Quiet emerald (`#10B981`) filled dot with `Check` icon.
     - Surface: Flat on canvas (zero raised card box), crisp hairline bottom separator, showing concise logged summary in `tabular-nums` (e.g. `Breakfast · 540 kcal · 34 g protein`) + subtle `Edit` / `+ Add` action (`44px` hit target).
   - **Pending / Upcoming Checkpoint**:
     - Track node: Hollow `#070809` circle with neutral `1.5px` slate border.
     - Surface: Flat on canvas, muted secondary label and single `min-h-[44px]` ghost/hairline action trigger (`+ Log`, `Start session`).
2. **Standard Chronological Sequence**:
   - **Morning check-in**: Readiness telemetry (`sleepHours`, `sleepQuality`, `soreness`, `fatigue`, optional `stress`). Submits cleanly when all 4 required inputs are filled.
   - **Breakfast / Lunch / Dinner / Snacks**: Grouped compact fuel ledger rows showing logged calories & protein (`tabular-nums`), `"AI estimate"` tap-for-details provenance dot on unconfirmed photo scans (never showing unconfirmed numbers inside daily confirmed totals), and inline `+ Log meal` / `Scan photo` actions.
   - **Training**: Scheduled session title from active workout plan (or `"No session scheduled"` / `"Rest day"`), with one-tap `Start workout` / `Log sport` action launching `/train`.
   - **Weigh-in (optional)**: Today's scale entry (`70.8 kg`) or quiet `Log weigh-in` trigger (`min-h-[44px]`).

---

## 4. Right Rail — Weekly Context (`320px–340px`, Desktop)

Separated by `1px` vertical hairline on desktop and clean top hairline below the timeline on `390px` mobile. Uses **zero cards inside cards** — only hairline sections:

1. **`This week` (Training Adherence)**:
   - Header: `This week` + quiet `2 / 4 sessions` (`tabular-nums`) or `Weekly goal not set` when unconfigured.
   - Compact **7-day adherence strip** (`M T W T F S S` interactive day nodes, `min-h-[44px]` touch/focus targets, emerald fill for logged days, lime outline ring for today, `sr-only` table & keyboard/hover status readout).
2. **`Weight trend` (7-Day Rolling)**:
   - Header: `Weight trend` + weekly delta (`+0.28 kg` or `0 / 3 weigh-ins`) + tap-for-details provenance dot (`calculated_estimate`).
   - Honest empty state when `< 3` entries exist (`"Need 3 weigh-ins"`), OR smooth zero-dep SVG sparkline + dashed rolling average (`TrendChart` grammar, `tabular-nums`, keyboard/hover tooltips, `sr-only` data table).
3. **`Weekly workload` (Quiet Summary Line)**:
   - Single compact hairline-separated summary row for multi-sport load (`No sessions` neutral state when 0 workouts and 0 activities exist in the 7-day window — never `"OPTIMAL"`).

---

## 5. Truth-in-UI, Contrast & Accessibility Rules

- **Zero Fabricated Numbers**: Missing targets, unlogged morning check-ins, and empty weights render `—` or explicit guided prompts (`"Check in"`, `"Set calorie target"`, `"Need 3 weigh-ins"`, `"No sessions"`).
- **Selective Provenance**: Tap-for-details `<ProvenanceDot />` (`44px` hit target or accessible disclosure button) appears **only** on targets, calculated estimates, and AI-derived values — never repeated identically on every row.
- **Typography & Numerals**: Large KPI values in bold `Barlow Condensed` (`tabular-nums`), crisp `Inter` labels in sentence case (no `UPPERCASE MONO` noise on every sub-label).
- **Motion & Touch Targets**: Check-in expanders and toast notices use `200ms–320ms` transform/opacity rules honoring `@media (prefers-reduced-motion: reduce)`. Every button, link, and day marker maintains `>= 44×44px` interactive bounds with `>= 8px` spacing.
