import React from "react";
import { Link } from "react-router-dom";
import { CountUp } from "@/components/ui/CountUp";
import { Badge, ProvenanceDot } from "@/components/ui/Badge";
import { AlertCircle } from "lucide-react";
import { DisplayBadge, Provenance } from "@/types";

interface NutritionTotalsHeaderProps {
  confirmedTotals: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    entryCount: number;
  };
  unconfirmedCalories: number;
  unconfirmedCount: number;
  calorieTargetKcal: number | null;
  calorieProvenance?: Provenance | DisplayBadge;
  proteinTargetG: number | null;
  proteinMinG: number | null;
  proteinMaxG: number | null;
  proteinProvenance?: Provenance | DisplayBadge;
  carbsTargetG?: number | null;
  fatTargetG?: number | null;
  isLoading?: boolean;
}

export const NutritionTotalsHeader: React.FC<NutritionTotalsHeaderProps> = ({
  confirmedTotals,
  unconfirmedCalories,
  unconfirmedCount,
  calorieTargetKcal,
  calorieProvenance = "provisional_default",
  proteinTargetG,
  proteinMinG,
  proteinMaxG,
  proteinProvenance = "provisional_default",
  carbsTargetG = null,
  fatTargetG = null,
  isLoading = false,
}) => {
  const hasCalorieTarget = calorieTargetKcal !== null && calorieTargetKcal > 0;

  const pct = (v: number, t: number) =>
    Math.min(100, t > 0 ? Math.round((v / t) * 100) : 0);

  if (isLoading) {
    return (
      <div className="border-y border-white/[0.08] py-4 space-y-3 animate-pulse">
        <div className="h-5 w-44 bg-athloniq-surface rounded" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="h-14 bg-athloniq-surface rounded" />
          <div className="h-14 bg-athloniq-surface rounded" />
          <div className="h-14 bg-athloniq-surface rounded" />
          <div className="h-14 bg-athloniq-surface rounded" />
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Daily macro totals" className="space-y-3">
      {/* Quiet hairline notice when target is uncalibrated */}
      {!hasCalorieTarget && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-2.5 px-3.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] text-xs">
          <div className="flex items-center gap-2 text-slate-200 min-w-0">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Calorie target not set — finish onboarding</span>
          </div>
          <Link
            to="/profile?step=biometrics"
            className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-athloniq-lime hover:underline shrink-0"
          >
            Finish Onboarding
          </Link>
        </div>
      )}

      {/* Single Hairline-Divided Totals Strip */}
      <div className="border-y border-white/[0.08] grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
        {/* Energy / Logged */}
        <div className="py-3.5 md:pr-5 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">
              {hasCalorieTarget ? "Calories" : "Daily logged"}
            </span>
            <ProvenanceDot compact provenance={calorieProvenance} />
          </div>

          {hasCalorieTarget ? (
            <>
              <div className="font-display text-2xl font-bold text-white tabular-nums leading-none">
                <CountUp
                  value={confirmedTotals.caloriesKcal}
                  suffix={` / ${calorieTargetKcal} kcal`}
                />
              </div>
              <div className="h-1.5 w-full rounded-full bg-athloniq-well overflow-hidden">
                <div
                  className="h-full bg-athloniq-lime rounded-full transition-all duration-300"
                  style={{ width: `${pct(confirmedTotals.caloriesKcal, calorieTargetKcal!)}%` }}
                />
              </div>
            </>
          ) : (
            <div className="font-display text-2xl font-bold text-white tabular-nums leading-none">
              <CountUp value={confirmedTotals.caloriesKcal} suffix=" kcal logged" />
            </div>
          )}

          {unconfirmedCount > 0 && (
            <div>
              <Badge variant="amber">
                +{unconfirmedCalories} kcal unconfirmed (excluded)
              </Badge>
            </div>
          )}
        </div>

        {/* Protein */}
        <div className="py-3.5 md:px-5 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Protein</span>
            <ProvenanceDot compact provenance={proteinProvenance} />
          </div>

          {proteinTargetG !== null && proteinTargetG > 0 ? (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                <CountUp value={confirmedTotals.proteinG} suffix={` / ${proteinTargetG} g`} />
              </div>
              <div className="h-1.5 w-full rounded-full bg-athloniq-well overflow-hidden">
                <div
                  className="h-full bg-athloniq-emerald rounded-full transition-all duration-300"
                  style={{ width: `${pct(confirmedTotals.proteinG, proteinTargetG)}%` }}
                />
              </div>
              {proteinMinG !== null && proteinMaxG !== null && (
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Range {proteinMinG}–{proteinMaxG} g
                </div>
              )}
            </>
          ) : (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                <CountUp value={confirmedTotals.proteinG} suffix=" g logged" />
              </div>
              <div className="text-xs text-slate-500">Target not set</div>
            </>
          )}
        </div>

        {/* Carbs */}
        <div className="py-3.5 md:px-5 space-y-2 min-w-0">
          <span className="text-xs font-medium text-slate-400 block">Carbohydrates</span>
          {carbsTargetG !== null && carbsTargetG > 0 ? (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-amber-400">
                <CountUp value={confirmedTotals.carbsG} suffix={` / ${carbsTargetG} g`} />
              </div>
              <div className="h-1.5 w-full rounded-full bg-athloniq-well overflow-hidden">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all duration-300"
                  style={{ width: `${pct(confirmedTotals.carbsG, carbsTargetG)}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-amber-400">
                <CountUp value={confirmedTotals.carbsG} suffix=" g logged" />
              </div>
              <div className="text-xs text-slate-500">Target not set</div>
            </>
          )}
        </div>

        {/* Fats */}
        <div className="py-3.5 md:pl-5 space-y-2 min-w-0">
          <span className="text-xs font-medium text-slate-400 block">Fat</span>
          {fatTargetG !== null && fatTargetG > 0 ? (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-slate-200">
                <CountUp value={confirmedTotals.fatG} suffix={` / ${fatTargetG} g`} />
              </div>
              <div className="h-1.5 w-full rounded-full bg-athloniq-well overflow-hidden">
                <div
                  className="h-full bg-white/60 rounded-full transition-all duration-300"
                  style={{ width: `${pct(confirmedTotals.fatG, fatTargetG)}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="font-mono text-lg font-bold tabular-nums text-slate-200">
                <CountUp value={confirmedTotals.fatG} suffix=" g logged" />
              </div>
              <div className="text-xs text-slate-500">Target not set</div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
