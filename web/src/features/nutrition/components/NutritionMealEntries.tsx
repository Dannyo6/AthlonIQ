import React from "react";
import { MEAL_SLOTS } from "../constants";
import { FoodEntry, MealSlot } from "@/types";
import { Plus, Copy, Trash2, Edit3, Check } from "lucide-react";
import { ProvenanceDot } from "@/components/ui/Badge";
import { NutritionTabId } from "./NutritionMealTabs";

interface NutritionMealEntriesProps {
  entries: FoodEntry[];
  activeTab: NutritionTabId;
  onEditEntry: (entry: FoodEntry) => void;
  onDuplicateEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onAddClick: (slot: MealSlot) => void;
}

export const NutritionMealEntries: React.FC<NutritionMealEntriesProps> = ({
  entries,
  activeTab,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onAddClick,
}) => {
  const visibleSlots =
    activeTab === "all"
      ? MEAL_SLOTS
      : MEAL_SLOTS.filter((s) => s.id === activeTab);

  // Confirmed entries only inside daily meal checkpoints
  const confirmedEntries = entries.filter((e) => {
    return e.is_confirmed !== undefined ? Boolean(e.is_confirmed) : Boolean(e.isConfirmed);
  });

  return (
    <section aria-label="Meal checkpoints" className="min-w-0">
      <div className="relative pl-8 before:content-[''] before:absolute before:left-[9px] before:top-4 before:bottom-4 before:w-px before:bg-white/[0.09]">
        {visibleSlots.map((slot, index) => {
          const slotEntries = confirmedEntries.filter((e) => e.mealSlot === slot.id);
          const slotKcal = slotEntries.reduce(
            (sum, e) => sum + Math.round(e.caloriesKcal * e.quantity),
            0
          );
          const hasEntries = slotEntries.length > 0;
          const isLast = index === visibleSlots.length - 1;

          return (
            <div
              key={slot.id}
              data-surface="flat"
              className={`relative py-4 ${isLast ? "" : "border-b border-athloniq-border"}`}
            >
              {/* Timeline Status Node */}
              <span
                className={`absolute -left-8 top-5 h-5 w-5 rounded-full flex items-center justify-center ${
                  hasEntries
                    ? "bg-athloniq-emerald text-athloniq-dark"
                    : "bg-athloniq-dark border-2 border-slate-600"
                }`}
                aria-hidden="true"
              >
                {hasEntries && <Check className="h-3 w-3 stroke-[3]" />}
              </span>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h3 className="text-sm font-semibold text-white">{slot.label}</h3>
                  {slotKcal > 0 && (
                    <span className="text-xs font-mono text-athloniq-lime tabular-nums">
                      {slotKcal} kcal
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onAddClick(slot.id)}
                  aria-label={`Add food to ${slot.label}`}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-athloniq-border text-slate-400 hover:text-athloniq-lime hover:border-athloniq-lime/40 transition-colors shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {!hasEntries ? (
                <p className="text-xs text-slate-500 pt-1.5">
                  No entries logged for {slot.label}
                </p>
              ) : (
                <div className="mt-2 divide-y divide-white/[0.06] border-t border-white/[0.06]">
                  {slotEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between py-2.5 gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-white truncate">
                            {entry.foodName}
                          </span>
                          <span className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
                            ×{entry.quantity}
                          </span>
                          <ProvenanceDot compact provenance={entry.provenance} />
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                          {Math.round(entry.caloriesKcal * entry.quantity)} kcal · P{" "}
                          {Math.round(entry.proteinG * entry.quantity * 10) / 10}g · C{" "}
                          {Math.round(entry.carbsG * entry.quantity * 10) / 10}g · F{" "}
                          {Math.round(entry.fatG * entry.quantity * 10) / 10}g
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
                          title="Edit"
                          aria-label={`Edit ${entry.foodName}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateEntry(entry)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-athloniq-lime hover:bg-white/[0.05] transition-colors"
                          title="Duplicate"
                          aria-label={`Duplicate ${entry.foodName}`}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete"
                          aria-label={`Delete ${entry.foodName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
