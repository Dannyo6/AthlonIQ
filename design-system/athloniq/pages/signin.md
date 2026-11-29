# Sign-In & Sign-Up Portal Specification (`signin.md`)

> **PROJECT:** AthlonIQ — **Locked Concept A: Borderless Nocturnal Stage + Bayer Dither** (UI-10A Phase 1)
> **Scope:** Unauthenticated entry portal (`/signin`) for sign-in, account creation, and password reset.
> **Precedence:** Inherits carbon-obsidian tokens and scoped `/signin`-only WebGL2 policy from [`MASTER.md`](../MASTER.md).

---

## 1. Stage & Scoped WebGL2 Atmosphere

- **Full-Bleed Carbon Canvas (`#070809`)**:
  - Background runs edge-to-edge on `#070809` (`--color-bg`).
  - Mounts AthlonIQ's `/signin`-only, zero-dependency WebGL2 ordered 8×8 Bayer `<Dither />` (`obsidian [0.027, 0.031, 0.035]` -> muted emerald `[0.063, 0.24, 0.165]` -> subtle lime `[0.42, 0.64, 0.2]`, `pixelSize: 2`, `waveSpeed: 0.035`, `opacity: 0.70`), which unmounts completely upon authentication.
  - Under `prefers-reduced-motion: reduce`, `<Dither />` freezes immediately to a calm static frame and disables pointer ripple/hover redraws. When `webgl2` is unavailable, falls back seamlessly to pure CSS gradients.
- **Center Vignette Scrim (`.auth-dither-vignette`)**:
  - Smooth elliptical radial gradient anchored over center viewport (`rgba(7,8,9,0.88)` -> `rgba(7,8,9,0.52)` -> `transparent`) so ordered dither waves shimmer cleanly along the upper horizon and perimeter while keeping the centered form on quiet near-black (`>= 4.5:1` contrast).

---

## 2. Borderless Composition (Zero Card Box, Zero Split Screen)

Concept A rejects heavy modal boxes, promotional sidebars, and bulleted marketing copy:

1. **Top-Left Viewport Brand Anchor (`24px–32px` inset on desktop; `20px` on `390px` mobile)**:
   - Exact **AlphaWave** `<BrandMark />` squircle (`36×36px`, `--color-surface` `#14171A`, `#1E2226` stroke, `--color-lime` rounded diamond + `0.78`-opacity `--color-emerald` wave crest).
   - Paired with bold white **`AthlonIQ`** wordmark in `Barlow Condensed` (`24px`, mixed case, tight `0.01em` tracking — **never** hollow diamond, **never** spaced all-caps `A T H L O N I Q`, **never** neon green `IQ`).
2. **Centered Borderless Form Column (`max-w-[380px]`, floating directly on the scrimmed nocturnal stage)**:
   - **No visible card border, backdrop box, or box-shadow wrapper** around the form.
   - **Headline & Subhead**:
     - Condensed display title in white `Barlow Condensed` (`32px–36px`, `font-bold`): `Welcome back` (Sign-In mode), `Create your account` (Create-Account mode), or `Reset password` (Reset mode).
     - Quiet subtitle in `#94A3B8` (`14px`): `"Train with precision. Recover with clarity."`
   - **Mode Switcher (`Sign in` / `Create account`)**:
     - Clean two-segment hairline control (`#0A0B0D` well with `1px` `rgba(255,255,255,0.08)` hairline, `10px` radius), each button `min-h-[44px]`, active tab highlighted with subtle `#14171A` elevated surface and crisp white text.
   - **Form Fields & Controls**:
     - `Athlete name` (`name="fullName"`, `autoComplete="name"`, Create-Account mode only)
     - `Email` (`name="email"`, `type="email"`, `autoComplete="email"`, required)
     - `Password` (`name="password"`, `type="password"`, `autoComplete="current-password"` / `"new-password"`, `minLength={6}`) with **`Forgot password?`** text button right-aligned directly on the Password label row (`min-h-[44px]` accessible hit target when inline/focused without stretching label spacing awkwardly).
     - **Inputs**: Recessed `#0A0B0D` `.surface-well` inputs (`min-h-[44px]`, `10px` radius, `1px` `rgba(255,255,255,0.10)` border, electric-lime `#BEF264` focus border & `2px` focus-visible ring, matching dark autofill override).
     - **Show/Hide Password Toggle**: `44×44px` `Eye` / `EyeOff` (`lucide-react`, `strokeWidth={2}`) icon button positioned at the trailing edge of the password input (`type="button"`, `aria-label="Show password"` / `"Hide password"`, `aria-pressed`).
     - **Inline Validation & Rate-Limit Feedback**: Accessible `role="alert"` banner above inputs with clear copy.
   - **Primary CTA**:
     - Single full-width electric-lime (`#BEF264`) button with deep carbon ink (`#070809`, `font-bold`, `min-h-[48px]`, `10px` radius): `"Sign in"` / `"Create account"` / `"Send reset link"`.

---

## 3. Strict Prohibitions & Mobile Behavior (`390px`)

- **Strict Removals**:
  - ❌ Surrounding glass/bordered card wrapper around the form
  - ❌ Two-column feature/marketing split screen or feature bullet lists
  - ❌ `"ROW-LEVEL SECURITY GATEWAY"`, PostgreSQL / RLS policy mentions, `"Engine"`, `"OS"`, or internal copy
  - ❌ Fake or unconfigured Google / Apple OAuth buttons
  - ❌ Any raw hex colors in JSX/CSS outside `:root`, or any cyan/purple/orange accents
- **Mobile (`390×844`)**:
  - Same borderless centered silhouette (`px-5`), top-left `<BrandMark />` + `AthlonIQ` anchor sitting cleanly above the centered `max-w-[380px]` column with generous vertical margin and zero horizontal overflow (`scrollWidth <= 390`).
