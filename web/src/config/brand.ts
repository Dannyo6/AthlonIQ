/**
 * AthlonIQ Brand & Theme Design System Configuration
 * Strict Dark Graphite & Electric Lime Palette
 */

export const BRAND_CONFIG = {
  name: "AthlonIQ",
  tagline: "Personal Performance & Physique Ledger",
  shortDesc: "Precision training, nutrition, biometrics, and recovery in one quiet ledger.",
  version: "0.1.0",
  releasePhase: "Phase 1 (Core Identity & Training Ledger)",
  theme: {
    darkBg: "var(--color-bg)",
    cardBg: "var(--color-card)",
    surfaceBg: "var(--color-surface)",
    borderColor: "var(--color-border)",
    colors: {
      lime: "var(--color-lime)",
      emerald: "var(--color-emerald)",
      amber: "var(--color-amber)",
      rose: "var(--color-rose)",
    },
  },
  navItems: [
    { id: "today", label: "Today", icon: "LayoutDashboard" },
    { id: "fuel", label: "Fuel", icon: "Utensils" },
    { id: "train", label: "Train", icon: "Dumbbell" },
    { id: "recover", label: "Recover", icon: "Moon" },
    { id: "progress", label: "Progress", icon: "TrendingUp" },
  ],
  links: {
    docs: "/docs/ARCHITECTURE.md",
    github: "https://github.com/athloniq/athloniq",
  },
} as const;

export type NavigationItemId = (typeof BRAND_CONFIG.navItems)[number]["id"];
