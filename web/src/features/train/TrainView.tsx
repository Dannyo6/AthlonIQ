import React, { Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { Dumbbell, Activity } from "lucide-react";
import { RouteLoadingSkeleton } from "@/components/ui/RouteLoadingSkeleton";
import { useUnsavedWork } from "@/features/navigation/UnsavedWorkContext";

const LazyWorkoutsView = React.lazy(() =>
  import("@/features/workouts/WorkoutsView").then((m) => ({ default: m.WorkoutsView }))
);
const LazyActivitiesView = React.lazy(() =>
  import("@/features/activities/ActivitiesView").then((m) => ({ default: m.ActivitiesView }))
);

export type TrainTabId = "strength" | "activities";

const TRAIN_TABS: { id: TrainTabId; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "strength", label: "Strength", icon: Dumbbell },
  { id: "activities", label: "Cardio & Sports", icon: Activity },
];

export const TrainView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { guardedNavigate } = useUnsavedWork();

  const rawTab = searchParams.get("tab");
  const activeTab: TrainTabId = rawTab === "activities" ? "activities" : "strength";

  const handleSelectTab = (tabId: TrainTabId) => {
    if (tabId === activeTab) return;
    const target = tabId === "activities" ? "/train?tab=activities" : "/train";
    if (guardedNavigate) {
      guardedNavigate(target);
      return;
    }
    setSearchParams(tabId === "activities" ? { tab: "activities" } : {});
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = TRAIN_TABS.findIndex((t) => t.id === activeTab);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      handleSelectTab(TRAIN_TABS[(idx + 1) % TRAIN_TABS.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      handleSelectTab(TRAIN_TABS[(idx - 1 + TRAIN_TABS.length) % TRAIN_TABS.length].id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Train Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-athloniq-border pb-4">
        <div>
          <h1
            id="page-heading"
            tabIndex={-1}
            className="font-display text-3xl sm:text-4xl font-bold text-white tracking-[0.015em] leading-none focus:outline-none"
          >
            Train
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Strength progressions, conditioning sessions, and multi-sport tracking.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Training modality"
          onKeyDown={handleKeyDown}
          className="inline-flex items-center p-1 rounded-xl bg-athloniq-well border border-athloniq-border gap-1 self-start sm:self-auto"
        >
          {TRAIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`train-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`train-panel-${tab.id}`}
                onClick={() => handleSelectTab(tab.id)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  selected
                    ? "bg-athloniq-surface text-athloniq-lime border border-athloniq-lime/35"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Panel */}
      <div
        role="tabpanel"
        id={`train-panel-${activeTab}`}
        aria-labelledby={`train-tab-${activeTab}`}
      >
        <Suspense fallback={<RouteLoadingSkeleton />}>
          {activeTab === "activities" ? <LazyActivitiesView /> : <LazyWorkoutsView />}
        </Suspense>
      </div>
    </div>
  );
};
