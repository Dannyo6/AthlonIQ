# Sign-In & Sign-Up Portal Specification (`signin.md`)

> **PROJECT:** AthlonIQ — **Locked Concept A: Borderless Nocturnal Stage + Luminous Bayer Dither** (UI-9B.6 / UI-10A)
> **Scope:** Unauthenticated entry portal (`/signin`) for sign-in, account creation, and password reset (`web/src/features/auth/SignInView.tsx`, `DitherBackdrop.tsx`, `Dither.tsx`).
> **Precedence:** Inherits carbon-obsidian tokens and scoped `/signin`-only WebGL2 policy from [`MASTER.md`](../MASTER.md).

---

## 1. Luminous Emerald-Lime Bayer Stage & Scoped WebGL2

- **Full-Bleed Carbon Canvas (`#070809`)**:
  - Background runs edge-to-edge on `#070809` (`--color-bg`).
  - Mounts AthlonIQ's `/signin`-only, zero-dependency ordered 8×8 Bayer WebGL2 `<Dither />` (`CARBON_BG [0.008, 0.011, 0.012]`, `HERO_WAVE [0.055, 0.34, 0.19]` swirling deep emerald clouds, `HERO_ACCENT [0.66, 0.90, 0.24]` electric-lime peak crests, `colorNum: 6`, `pixelSize: 2`, `waveSpeed: 0.032`, `waveFrequency: 2.3`, `waveAmplitude: 0.34`, `opacity: 0.85`), mounted outside `SignInView` in `App.tsx` so keystrokes never flicker WebGL and completely unmounted upon sign-in.
  - Under `prefers-reduced-motion: reduce`, `<Dither />` freezes statically on a single calm frame; when `webgl2` is unavailable, renders `null` cleanly over CSS canvas gradients.
- **Center Vignette Scrim (`.auth-dither-vignette`)**:
  - Soft radial dark carbon scrim centered behind the form (`rgba(7,8,9,0.86)` center -> `rgba(7,8,9,0.56)` mid -> `rgba(7,8,9,0.16)` outer edge) so swirling Bayer emerald/lime clouds stay vivid in the top-left, upper-right, and lower corners while keeping center typography at `>= 4.5:1` contrast.

---

## 2. Borderless Nocturnal Stage Layout (Zero Card Box, Zero Tab Bar)

1. **Full-Bleed Top Header Bar (`<header>`, Desktop & `390px` Mobile)**:
   - **Left:** `<BrandMark size="md" />` (exact AlphaWave squircle) + bold white **`AthlonIQ`** wordmark in `Barlow Condensed` (`text-xl sm:text-2xl font-bold tracking-[0.015em] text-white` — mixed case, tight athletic tracking, never spaced all-caps, never green `IQ`).
   - **Right:** Clean inline mode switcher (`min-h-[44px]` electric-lime link button):
     - Sign-In mode: muted `New here?` + **`Create account`**.
     - Create-Account / Reset mode: muted `Already have an account?` + **`Sign in`**.
2. **Centered Borderless Form Column (`<main className="... w-full max-w-[380px] mx-auto px-5">`)**:
   - **Zero surrounding box, border, card background, or `backdrop-blur` container.**
   - **Left-Aligned Display Header**:
     - `<h1>`: **`Welcome back`** (Sign in) / **`Create your account`** (Create account) / **`Reset password`** (Reset) in `Barlow Condensed` (`text-4xl sm:text-[42px] leading-none text-white`).
     - Subtitle: **`Train with precision. Recover with clarity.`** (`text-sm text-slate-400 mt-2 mb-7`).
   - **Sentence-Case Form Fields (No All-Caps Mono Labels)**:
     - `Athlete name` (`id="auth-fullname"`, `name="fullName"`, `autoComplete="name"`, `User` icon, Create-Account mode only).
     - `Email address` (`id="auth-email"`, `name="email"`, `autoComplete="email"`, `Mail` icon, placeholder `athlete@domain.com`).
     - `Password` (`id="auth-password"`, `name="password"`, `Lock` icon, placeholder `Enter your password`, right-aligned **`Forgot password?`** `min-h-[44px]` button on the label row in Sign-In mode, plus right-side `min-h-[44px] min-w-[44px]` show/hide password toggle using `Eye` / `EyeOff` with `aria-label="Show password"` / `"Hide password"` and `aria-pressed`).
     - **Recessed Wells**: `.surface-well bg-athloniq-well/90 border border-athloniq-border/80 rounded-xl min-h-[44px] focus:border-athloniq-lime/70` + dark tokenized `input:-webkit-autofill`.
   - **Primary CTA**:
     - Full-width `min-h-[48px] rounded-xl bg-athloniq-lime text-athloniq-dark font-semibold btn-lime-glow` button displaying **`Sign in`** + `ArrowRight` (or **`Create account`** + `ArrowRight`).
   - **Inline Feedback**: Accessible `role="alert"` inline validation/error banner and borderless check-your-email panel.

---

## 3. Strict Removals & `390px` Mobile Parity

- **Removed permanently**: Boxed card wrapper, segmented `Sign In / Create Account` tab bar, feature bullet lists, two-column split screen, `"ROW-LEVEL SECURITY GATEWAY"`, PostgreSQL/RLS copy, `"Engine"`, `"OS"`, and unconfigured OAuth buttons.
- **Mobile (`390×844`)**: Same full-bleed top header (`AthlonIQ` left, `New here? Create account` right) and centered `max-w-[380px]` borderless column with `px-5` and zero horizontal overflow (`scrollWidth <= 390`).
