import React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FoodEntry } from "@/types";
import { CheckCircle2, Edit3, Trash2 } from "lucide-react";

interface NutritionUnconfirmedSectionProps {
  unconfirmedEntries: FoodEntry[];
  onConfirmEntry: (entry: FoodEntry) => void;
  onEditEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
}

export const NutritionUnconfirmedSection: React.FC<NutritionUnconfirmedSectionProps> = ({
  unconfirmedEntries,
  onConfirmEntry,
  onEditEntry,
  onDeleteEntry,
}) => {
  const unconfirmedCount = unconfirmedEntries.length;
  const unconfirmedKcal = unconfirmedEntries.reduce(
    (sum, e) => sum + Math.round(e.caloriesKcal * e.quantity),
    0
  );

  return (
    <section
      aria-label="Unconfirmed AI estimates"
      data-surface={unconfirmedCount > 0 ? "raised" : "flat"}
      className={
        unconfirmedCount > 0
          ? "rounded-xl bg-athloniq-card border border-amber-500/35 p-4 sm:p-5 space-y-3"
          : "border-t border-athloniq-border pt-5 space-y-2"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-sm font-semibold text-white">
            Unconfirmed AI Estimates
          </h3>
          <span className="text-xs font-mono text-amber-300 tabular-nums">
            {unconfirmedCount} {unconfirmedCount === 1 ? "item" : "items"}
          </span>
          {unconfirmedCount > 0 && (
            <Badge variant="amber">
              +{unconfirmedKcal} kcal excluded from daily totals
            </Badge>
          )}
        </div>
      </div>

      {unconfirmedCount === 0 ? (
        <div className="text-xs text-slate-400 space-y-0.5">
          <p className="font-medium text-slate-300">No unconfirmed AI estimates</p>
          <p className="text-slate-500">
            All food entries for this date are verified and counted toward your daily totals.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-athloniq-border border-t border-athloniq-border">
          {unconfirmedEntries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
            >
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-white">{entry.foodName}</span>
                  <span className="text-[11px] text-slate-400 capitalize">{entry.mealSlot}</span>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    ×{entry.quantity} {entry.servingLabel}
                  </span>
                  <Badge variant="amber">UNCONFIRMED</Badge>
                </div>
                <div className="text-xs text-slate-300 font-mono tabular-nums">
                  {Math.round(entry.caloriesKcal * entry.quantity)} kcal · P{" "}
                  {Math.round(entry.proteinG * entry.quantity * 10) / 10}g · C{" "}
                  {Math.round(entry.carbsG * entry.quantity * 10) / 10}g · F{" "}
                  {Math.round(entry.fatG * entry.quantity * 10) / 10}g
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onConfirmEntry(entry)}
                  className="min-h-[44px] gap-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm</span>
                </Button>
                <button
                  type="button"
                  onClick={() => onEditEntry(entry)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-athloniq-border text-slate-400 hover:text-white transition-colors"
                  title="Edit entry"
                  aria-label={`Edit unconfirmed ${entry.foodName}`}
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-athloniq-border text-slate-400 hover:text-rose-400 transition-colors"
                  title="Discard"
                  aria-label={`Discard unconfirmed ${entry.foodName}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
