import React from "react";
import { ChevronLeft, ChevronRight, Camera, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { resolveDateInTimezone, isValidTimezone } from "@/lib/weeklyConsistency";

interface NutritionDateNavProps {
  selectedDate: string; // YYYY-MM-DD
  onDateChange: (newDate: string) => void;
  timezone?: string | null;
  onOpenPhotoModal: () => void;
  onToggleAddPanel: () => void;
  showAddPanel: boolean;
}

export const NutritionDateNav: React.FC<NutritionDateNavProps> = ({
  selectedDate,
  onDateChange,
  timezone,
  onOpenPhotoModal,
  onToggleAddPanel,
}) => {
  const activeTimezone = isValidTimezone(timezone) ? timezone!.trim() : "Asia/Kolkata";
  const todayInTimezone = resolveDateInTimezone(undefined, activeTimezone);

  const handlePrevDay = () => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const prev = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0));
    onDateChange(prev.toISOString().split("T")[0]);
  };

  const handleNextDay = () => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));
    onDateChange(next.toISOString().split("T")[0]);
  };

  const handleToday = () => {
    onDateChange(todayInTimezone);
  };

  const isToday = selectedDate === todayInTimezone;

  const formattedDate = (() => {
    try {
      const [y, m, d] = selectedDate.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      return new Intl.DateTimeFormat("en-US", {
        timeZone: activeTimezone,
        weekday: "long",
        month: "short",
        day: "numeric",
      }).format(dt);
    } catch {
      return selectedDate;
    }
  })();

  return (
    <header className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-slate-400">
            Indian Nutrition &amp; Energy Balance
          </p>
          <h1
            id="page-heading"
            tabIndex={-1}
            className="font-display text-3xl sm:text-4xl font-bold tracking-[0.015em] text-white leading-tight focus:outline-none"
          >
            Fuel
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="secondary"
            onClick={onOpenPhotoModal}
            className="min-h-[44px] gap-1.5"
          >
            <Camera className="h-4 w-4 text-athloniq-lime" aria-hidden="true" />
            <span>Analyze Photo</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={onToggleAddPanel}
            className="min-h-[44px] gap-1.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log Meal</span>
          </Button>
        </div>
      </div>

      {/* Slim Hairline Date Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-white/[0.08]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handlePrevDay}
            aria-label="Previous day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleToday}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors ${
              isToday
                ? "text-athloniq-lime bg-athloniq-lime/10 border border-athloniq-lime/30"
                : "text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            Today
          </button>

          <button
            type="button"
            onClick={handleNextDay}
            aria-label="Next day"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="text-sm font-semibold text-white pl-2 tabular-nums">
            {formattedDate}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 hidden md:inline">{activeTimezone}</span>
          <input
            type="date"
            aria-label="Select date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="min-h-[44px] bg-transparent border border-athloniq-border rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-athloniq-lime focus:outline-none font-mono tabular-nums"
          />
        </div>
      </div>
    </header>
  );
};
