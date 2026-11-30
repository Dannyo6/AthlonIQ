import React, { useState, useEffect, useMemo, useRef, Suspense } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useInRouterContext,
  BrowserRouter,
} from "react-router-dom";
import { BRAND_CONFIG } from "@/config/brand";
import { AthloniqProvider, useAthloniqState } from "@/hooks/useAthloniqState";
import { flushAllDeferredDeletes } from "@/hooks/useDeferredDelete";
import { useAuth } from "@/features/auth/AuthContext";
import { SignInView } from "@/features/auth/SignInView";
import { RouteLoadingSkeleton } from "@/components/ui/RouteLoadingSkeleton";
import { NotFoundView } from "@/features/navigation/NotFoundView";
import {
  UnsavedWorkProvider,
  useUnsavedWork,
} from "@/features/navigation/UnsavedWorkContext";
import { GuardedNavLink } from "@/features/navigation/GuardedNavLink";
import { BrandMark } from "@/components/ui/BrandMark";
import { DitherBackdrop } from "@/components/ui/DitherBackdrop";
import { usePwa } from "@/features/pwa/usePwa";
import { PwaUpdateBanner, PwaOfflineBanner } from "@/features/pwa/PwaComponents";
import {
  LayoutDashboard,
  Dumbbell,
  Utensils,
  Moon,
  TrendingUp,
  MessageSquare,
  User,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  Database,
  RotateCcw,
  LogOut,
  RefreshCw,
  CloudOff,
  UploadCloud,
  ShieldAlert,
  Download,
} from "lucide-react";

// Lazy-loaded feature views & sheets (strictly code-split to protect initial bundle budget)
const LazyDashboardView = React.lazy(() =>
  import("@/features/dashboard/DashboardView").then((m) => ({ default: m.DashboardView }))
);
const LazyNutritionView = React.lazy(() =>
  import("@/features/nutrition/NutritionView").then((m) => ({ default: m.NutritionView }))
);
const LazyTrainView = React.lazy(() =>
  import("@/features/train/TrainView").then((m) => ({ default: m.TrainView }))
);
const LazyRecoveryView = React.lazy(() =>
  import("@/features/recovery/RecoveryView").then((m) => ({ default: m.RecoveryView }))
);
const LazyProgressView = React.lazy(() =>
  import("@/features/progress/ProgressView").then((m) => ({ default: m.ProgressView }))
);
const LazyCoachView = React.lazy(() =>
  import("@/features/coach/CoachView").then((m) => ({ default: m.CoachView }))
);
const LazyProfileView = React.lazy(() =>
  import("@/features/profile/ProfileView").then((m) => ({ default: m.ProfileView }))
);
const LazyAskCoachSheet = React.lazy(() =>
  import("@/features/coach/components/AskCoachSheet").then((m) => ({ default: m.AskCoachSheet }))
);

const ROUTE_TITLES: Record<string, string> = {
  "/today": "Today — AthlonIQ",
  "/fuel": "Fuel — AthlonIQ",
  "/train": "Train — AthlonIQ",
  "/recover": "Recover — AthlonIQ",
  "/progress": "Progress — AthlonIQ",
  "/coach": "Coach — AthlonIQ",
  "/profile": "Profile & Setup — AthlonIQ",
};

export const NAV_ITEMS = [
  { id: "today", path: "/today", label: "Today", icon: LayoutDashboard },
  { id: "fuel", path: "/fuel", label: "Fuel", icon: Utensils },
  { id: "train", path: "/train", label: "Train", icon: Dumbbell },
  { id: "recover", path: "/recover", label: "Recover", icon: Moon },
  { id: "progress", path: "/progress", label: "Progress", icon: TrendingUp },
] as const;

export const MOBILE_DOCK_ITEMS = NAV_ITEMS;

const AppShell: React.FC = () => {
  const [askOpen, setAskOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [brandIntroClass] = useState(() => {
    try {
      if (typeof sessionStorage !== "undefined" && !sessionStorage.getItem("athloniq_brand_drawn")) {
        return "brand-intro-draw";
      }
    } catch {
      // Ignore storage access failures in restricted environments
    }
    return "";
  });

  const accountMenuRef = useRef<HTMLDivElement>(null);
  const lastPathnameRef = useRef<string>(useLocation().pathname);
  const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === "true";

  const location = useLocation();
  const { guardedNavigate } = useUnsavedWork();

  const { user, signOut, reAuthRequired, dismissReAuthPrompt, authToast, clearAuthToast } = useAuth();
  const { needRefresh, applyUpdate, dismissUpdate, isOnline, canInstall, installApp } = usePwa();

  const {
    profile,
    toast,
    hideToast,
    isDemoFixtureActive,
    loadDemoFixture,
    resetDemoFixture,
    syncStatus,
    syncError,
    retrySync,
    legacyImportAvailable,
    legacyImportCounts,
    runLegacyImport,
    dismissLegacyImport,
  } = useAthloniqState();

  // Mark crest draw animation complete once per browser session
  useEffect(() => {
    if (!brandIntroClass) return;
    try {
      sessionStorage.setItem("athloniq_brand_drawn", "1");
    } catch {
      // Ignore storage write failures
    }
  }, [brandIntroClass]);

  // Document title, deferred delete route flush, and heading focus management per route
  useEffect(() => {
    const currentPath = location.pathname;
    if (lastPathnameRef.current !== currentPath) {
      flushAllDeferredDeletes();
      lastPathnameRef.current = currentPath;
    }
    document.title = ROUTE_TITLES[currentPath] || "AthlonIQ";

    requestAnimationFrame(() => {
      const heading =
        document.getElementById("page-heading") ||
        document.querySelector("main h1");
      if (heading instanceof HTMLElement) {
        if (!heading.hasAttribute("tabindex")) {
          heading.setAttribute("tabindex", "-1");
        }
        heading.focus({ preventScroll: false });
      }
    });
  }, [location.pathname]);

  // Dismiss account popover on Escape or outside click
  useEffect(() => {
    if (!accountMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (accountMenuRef.current && target && !accountMenuRef.current.contains(target)) {
        // Ignore clicks on the toggle buttons themselves (handled by button onClick)
        if (target instanceof Element && target.closest("[data-account-trigger='true']")) {
          return;
        }
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [accountMenuOpen]);

  const activeNavIndex = useMemo(() => {
    const p = location.pathname;
    if (p === "/" || p === "/today") return 0;
    if (p === "/fuel" || p === "/nutrition") return 1;
    if (p === "/train" || p === "/workouts" || p === "/activities") return 2;
    if (p === "/recover" || p === "/recovery") return 3;
    if (p === "/progress") return 4;
    return -1;
  }, [location.pathname]);

  const initials = (profile.fullName || user?.email || "AQ")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen text-slate-100 flex flex-col md:flex-row font-sans relative z-10 antialiased selection:bg-athloniq-lime/30 selection:text-white">
      {/* PWA Offline Persistent Banner */}
      <PwaOfflineBanner isOnline={isOnline} />

      {/* PWA Service Worker Update Prompt Banner */}
      <PwaUpdateBanner
        needRefresh={needRefresh}
        onUpdate={applyUpdate}
        onDismiss={dismissUpdate}
      />

      {/* Re-auth Expired Session Modal */}
      {reAuthRequired && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-athloniq-dark/85 backdrop-blur-md motion-enter">
          <div className="max-w-md w-full bg-athloniq-card border border-amber-500/40 rounded-2xl p-6 shadow-2xl text-center space-y-4">
            <div className="h-12 w-12 rounded-xl bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center border border-amber-500/20">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Session Refresh Required</h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Your authenticated session has expired. Please sign in again to continue syncing your training logs.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={dismissReAuthPrompt}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-white/[0.04] border border-white/[0.08]"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-athloniq-lime hover:bg-athloniq-lime-hover transition-all shadow-glow-lime"
              >
                Sign In Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legacy localStorage Migration Modal */}
      {legacyImportAvailable && legacyImportCounts && (
        <div className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-athloniq-dark/80 backdrop-blur-sm motion-enter">
          <div className="max-w-md w-full bg-athloniq-card border border-athloniq-lime/40 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-athloniq-lime/10 text-athloniq-lime flex items-center justify-center border border-athloniq-lime/20 shrink-0">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Import Offline Athlete Data</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Previous local session entries were found in this browser:
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                  <div className="bg-athloniq-well/90 p-2 rounded-lg border border-white/[0.06]">
                    <div className="text-sm font-bold text-athloniq-emerald tabular-nums">{legacyImportCounts.food}</div>
                    <div className="text-[10px] text-slate-400">Foods</div>
                  </div>
                  <div className="bg-athloniq-well/90 p-2 rounded-lg border border-white/[0.06]">
                    <div className="text-sm font-bold text-athloniq-emerald tabular-nums">{legacyImportCounts.workouts}</div>
                    <div className="text-[10px] text-slate-400">Workouts</div>
                  </div>
                  <div className="bg-athloniq-well/90 p-2 rounded-lg border border-white/[0.06]">
                    <div className="text-sm font-bold text-athloniq-emerald tabular-nums">{legacyImportCounts.metrics}</div>
                    <div className="text-[10px] text-slate-400">Metrics</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={dismissLegacyImport}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white bg-white/[0.04] border border-white/[0.08]"
              >
                Skip Import
              </button>
              <button
                type="button"
                onClick={() => runLegacyImport()}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-athloniq-lime hover:bg-athloniq-lime-hover transition-all flex items-center gap-1.5 shadow-glow-lime"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Import</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth Toast Notification */}
      {authToast && (
        <div className="fixed top-4 right-4 left-4 md:left-auto md:max-w-md z-[9999] motion-slide-down">
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md ${
              authToast.type === "success"
                ? "bg-athloniq-card/95 border-athloniq-emerald/40 text-athloniq-emerald shadow-glow-emerald"
                : authToast.type === "warning"
                ? "bg-athloniq-card/95 border-amber-500/40 text-amber-300 shadow-surface"
                : "bg-athloniq-card/95 border-athloniq-lime/40 text-athloniq-lime shadow-glow-lime"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {authToast.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-athloniq-emerald" />}
              {authToast.type === "warning" && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />}
              {authToast.type === "info" && <Info className="h-4 w-4 shrink-0 text-athloniq-lime" />}
              <span className="text-xs font-semibold text-slate-100 truncate">{authToast.message}</span>
            </div>
            <button
              type="button"
              onClick={clearAuthToast}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss toast"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating System Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 left-4 md:left-auto md:max-w-md z-[9999] motion-slide-down">
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md ${
              toast.type === "success"
                ? "bg-athloniq-card/95 border-athloniq-emerald/40 text-athloniq-emerald shadow-glow-emerald"
                : toast.type === "warning"
                ? "bg-athloniq-card/95 border-amber-500/40 text-amber-300 shadow-surface"
                : "bg-athloniq-card/95 border-athloniq-lime/40 text-athloniq-lime shadow-glow-lime"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-athloniq-emerald" />}
              {toast.type === "warning" && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />}
              {toast.type === "info" && <Info className="h-4 w-4 shrink-0 text-athloniq-lime" />}
              <span className="text-xs font-semibold text-slate-100 truncate">{toast.message}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => toast.onAction?.()}
                  className="min-h-[44px] px-2.5 rounded-lg text-xs font-bold text-athloniq-lime hover:bg-white/10 transition-colors"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={hideToast}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 hover:text-white shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slim Top Mast (56px, < md) */}
      <header className="md:hidden h-14 px-4 flex items-center justify-between border-b border-white/[0.07] bg-athloniq-dark-nav/95 backdrop-blur-md sticky top-0 z-40">
        <GuardedNavLink
          to="/today"
          className="inline-flex items-center gap-2.5 min-h-[44px]"
          aria-label="AthlonIQ Today"
        >
          <BrandMark size="sm" className={brandIntroClass} />
          <span className="font-display font-bold text-white text-xl tracking-[0.015em] leading-none">
            {BRAND_CONFIG.name}
          </span>
        </GuardedNavLink>

        <div className="flex items-center gap-2">
          {syncStatus === "syncing" && (
            <span
              className="h-2 w-2 rounded-full bg-athloniq-lime animate-pulse"
              aria-label="Syncing"
              title="Syncing"
            />
          )}
          {syncStatus === "failed" && (
            <button
              type="button"
              onClick={() => retrySync()}
              className="min-h-[44px] px-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-semibold inline-flex items-center gap-1"
              aria-label="Retry sync"
            >
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            aria-label="Ask coach"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-300 hover:text-athloniq-lime hover:bg-white/[0.05] transition-colors tactile-press"
          >
            <MessageSquare className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-account-trigger="true"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
            className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full"
          >
            <span className="h-9 w-9 rounded-full bg-athloniq-surface border border-athloniq-border flex items-center justify-center text-xs font-mono font-bold text-athloniq-lime">
              {initials}
            </span>
            {!profile.onboardingCompleted && (
              <span
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-400"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </header>

      {/* The Spine: Fixed 64px Left Rail (Desktop md+) */}
      <aside
        data-testid="desktop-sidebar"
        className="hidden md:flex flex-col items-center md:w-16 shrink-0 z-40 md:sticky md:top-0 md:h-dvh bg-athloniq-dark-nav/92 backdrop-blur-md border-r border-white/[0.07] py-4 px-2 select-none"
      >
        {/* Top Crest */}
        <GuardedNavLink
          to="/today"
          aria-label="AthlonIQ Today"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl hover:bg-white/[0.04] transition-colors shrink-0"
        >
          <BrandMark size="md" className={brandIntroClass} />
        </GuardedNavLink>

        {/* Quiet sync alert only when non-idle */}
        {syncStatus === "syncing" && (
          <div className="mt-2" title="Syncing">
            <span className="block h-1.5 w-1.5 rounded-full bg-athloniq-lime animate-pulse" aria-label="Syncing" />
          </div>
        )}
        {syncStatus === "failed" && (
          <button
            type="button"
            onClick={() => retrySync()}
            title={syncError || "Sync failed — click to retry"}
            aria-label="Sync failed — retry"
            className="mt-2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <CloudOff className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* 5 Primary Destination Icons + Gliding Electric-Lime Indicator Bar */}
        <nav
          aria-label="Primary navigation"
          className="relative w-full flex flex-col items-center gap-2 mt-6 shrink-0"
        >
          {activeNavIndex >= 0 && (
            <span
              className="spine-active-bar"
              style={{ transform: `translateY(${activeNavIndex * 52}px)` }}
              aria-hidden="true"
            />
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <GuardedNavLink
                key={item.id}
                to={item.path}
                aria-label={item.label}
                className={({ isActive }) =>
                  `group relative min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl flex items-center justify-center transition-colors tactile-press ${
                    isActive
                      ? "bg-athloniq-surface text-athloniq-lime border border-white/[0.1]"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent"
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                <span className="spine-nav-tooltip" aria-hidden="true">
                  {item.label}
                </span>
              </GuardedNavLink>
            );
          })}
        </nav>

        {/* Breath space & vertical painted track-lane wordmark */}
        <div className="flex-1 flex items-center justify-center overflow-hidden py-3">
          <span className="spine-lane-mark font-display text-sm font-bold" aria-hidden="true">
            {BRAND_CONFIG.name}
          </span>
        </div>

        {/* Bottom Utility Actions: Ask Coach + Athlete Avatar Menu */}
        <div className="flex flex-col items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            aria-label="Ask coach"
            className="group relative min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl flex items-center justify-center text-slate-300 hover:text-athloniq-lime hover:bg-white/[0.05] border border-transparent hover:border-white/[0.08] transition-colors tactile-press"
          >
            <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            <span className="spine-nav-tooltip" aria-hidden="true">
              Ask Coach
            </span>
          </button>

          <button
            type="button"
            data-account-trigger="true"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
            className="group relative min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl flex items-center justify-center tactile-press"
          >
            <span className="h-9 w-9 rounded-full bg-athloniq-surface border border-athloniq-border flex items-center justify-center text-xs font-mono font-bold text-athloniq-lime group-hover:border-athloniq-lime/40 transition-colors">
              {initials}
            </span>
            {!profile.onboardingCompleted && (
              <span
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-400"
                title="Profile setup incomplete"
                aria-hidden="true"
              />
            )}
            <span className="spine-nav-tooltip" aria-hidden="true">
              {profile.fullName || "Account"}
            </span>
          </button>
        </div>
      </aside>

      {/* Account Menu Popover (shared across Desktop Spine & Mobile Mast) */}
      {accountMenuOpen && (
        <div
          ref={accountMenuRef}
          role="menu"
          aria-label="Account menu"
          className="fixed top-16 right-3 md:top-auto md:right-auto md:bottom-4 md:left-[72px] z-50 w-64 rounded-2xl bg-athloniq-card border border-athloniq-border shadow-2xl p-2 space-y-1 motion-enter"
        >
          <div className="px-3 py-2 border-b border-white/[0.07]">
            <div className="text-xs font-semibold text-white truncate">
              {profile.fullName || "Athlete"}
            </div>
            <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
              {user?.email || "Authenticated"}
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              guardedNavigate("/profile");
            }}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.05] flex items-center justify-between gap-2 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <User className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
              <span>Profile &amp; Setup</span>
            </span>
            {!profile.onboardingCompleted && (
              <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
            )}
          </button>

          {canInstall && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                installApp();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-athloniq-lime hover:bg-athloniq-lime/10 flex items-center gap-2.5 transition-colors"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Install App</span>
            </button>
          )}

          {demoEnabled && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                if (isDemoFixtureActive) {
                  resetDemoFixture();
                } else {
                  loadDemoFixture();
                }
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/[0.05] flex items-center gap-2.5 transition-colors"
            >
              {isDemoFixtureActive ? (
                <>
                  <RotateCcw className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Reset Demo</span>
                </>
              ) : (
                <>
                  <Database className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
                  <span>Load 14d Demo</span>
                </>
              )}
            </button>
          )}

          {syncStatus === "failed" && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                retrySync();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors"
            >
              <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Retry Cloud Sync</span>
            </button>
          )}

          <div className="pt-1 border-t border-white/[0.07]">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setAccountMenuOpen(false);
                flushAllDeferredDeletes();
                signOut();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Lazy Global Ask Coach Drawer/Sheet */}
      {askOpen && (
        <Suspense fallback={null}>
          <LazyAskCoachSheet isOpen={askOpen} onClose={() => setAskOpen(false)} />
        </Suspense>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 max-w-[1160px] mx-auto w-full px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-28 md:pb-12">
        {/* Prominent Demo Mode Banner */}
        {demoEnabled && isDemoFixtureActive && (
          <div className="mb-6 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-amber-300 motion-enter">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <div className="text-xs">
                <span className="font-bold">DEMO FIXTURE ACTIVE:</span>{" "}
                <span className="text-amber-200/90">
                  In-memory 14-day sample preview. Cloud writes are paused.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={resetDemoFixture}
              className="min-h-[44px] px-3 py-1 rounded-lg text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 shrink-0 transition-colors"
            >
              Reset to My State
            </button>
          </div>
        )}

        {/* Route Definitions with Suspense Fallback */}
        <Suspense fallback={<RouteLoadingSkeleton />}>
          <Routes>
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/signin" element={<Navigate to="/today" replace />} />
            <Route
              path="/today"
              element={
                <LazyDashboardView
                  onNavigate={(tab) => {
                    if (tab === "dashboard") guardedNavigate("/today");
                    else if (tab === "nutrition") guardedNavigate("/fuel");
                    else if (tab === "workouts") guardedNavigate("/train");
                    else if (tab === "activities") guardedNavigate("/train?tab=activities");
                    else if (tab === "recovery") guardedNavigate("/recover");
                    else guardedNavigate(`/${tab}`);
                  }}
                />
              }
            />
            <Route path="/fuel" element={<LazyNutritionView />} />
            <Route path="/train" element={<LazyTrainView />} />
            <Route path="/recover" element={<LazyRecoveryView />} />
            <Route path="/progress" element={<LazyProgressView />} />
            <Route path="/coach" element={<LazyCoachView />} />
            <Route path="/profile" element={<LazyProfileView />} />

            {/* Legacy Route Redirects */}
            <Route path="/nutrition" element={<Navigate to="/fuel" replace />} />
            <Route path="/workouts" element={<Navigate to="/train" replace />} />
            <Route path="/activities" element={<Navigate to="/train?tab=activities" replace />} />
            <Route path="/recovery" element={<Navigate to="/recover" replace />} />

            <Route path="*" element={<NotFoundView />} />
          </Routes>
        </Suspense>
      </main>

      {/* Mobile Bottom Navigation Dock (5 primary destinations, < md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-athloniq-dark-nav/95 border-t border-white/[0.08] px-2 py-1.5 safe-area-bottom flex items-center justify-around z-40 backdrop-blur-lg"
      >
        {MOBILE_DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <GuardedNavLink
              key={item.id}
              to={item.path}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-1.5 px-3 rounded-xl min-h-[44px] transition-all relative select-none ${
                  isActive ? "text-athloniq-lime font-semibold" : "text-slate-400 hover:text-slate-200"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[18px] w-[18px] ${isActive ? "text-athloniq-lime scale-105" : ""}`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] tracking-tight">{item.label}</span>
                  {isActive && (
                    <span
                      className="absolute bottom-0 w-6 h-0.5 bg-athloniq-lime rounded-full shadow-glow-lime"
                      aria-hidden="true"
                    />
                  )}
                </>
              )}
            </GuardedNavLink>
          );
        })}
      </nav>
    </div>
  );
};

// Safe helper to check if AthloniqState is available from outer tree
const EnsureAthloniqProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  let hasProvider = false;
  try {
    if (useAthloniqState()) {
      hasProvider = true;
    }
  } catch {
    hasProvider = false;
  }

  if (hasProvider) {
    return <>{children}</>;
  }

  return <AthloniqProvider>{children}</AthloniqProvider>;
};

// Safe helper to check if Router context exists (e.g. tests using MemoryRouter)
const EnsureRouter: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <>{children}</>;
  }
  return <BrowserRouter>{children}</BrowserRouter>;
};

export const App: React.FC = () => {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen text-slate-100 flex flex-col items-center justify-center p-6 relative z-10">
        <div className="flex flex-col items-center space-y-4 motion-enter">
          <BrandMark size="lg" />
          <div className="flex items-center gap-2 text-xs font-mono text-slate-400 tracking-wider">
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-athloniq-lime" />
            <span>Initializing AthlonIQ...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <DitherBackdrop />
        <SignInView />
      </>
    );
  }

  return (
    <EnsureAthloniqProvider>
      <EnsureRouter>
        <UnsavedWorkProvider>
          <AppShell />
        </UnsavedWorkProvider>
      </EnsureRouter>
    </EnsureAthloniqProvider>
  );
};
