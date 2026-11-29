import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ProvenanceDot } from "@/components/ui/Badge";
import { CountUp } from "@/components/ui/CountUp";
import type { DisplayBadge, Provenance, ReadinessResult } from "@/types";

export interface HeroStripProps {
  hasTodayCheckIn: boolean;
  readiness: ReadinessResult | null;
  caloriesConsumed: number;
  calorieTargetKcal: number | null;
  calorieProvenance: Provenance | DisplayBadge;
  proteinConsumedG: number;
  proteinTargetG: number | null;
  equipmentConfirmed: boolean;
  todayWorkoutsCount: number;
}

export const HeroStrip: React.FC<HeroStripProps> = ({
  hasTodayCheckIn,
  readiness,
  caloriesConsumed,
  calorieTargetKcal,
  calorieProvenance,
  proteinConsumedG,
  proteinTargetG,
  equipmentConfirmed,
  todayWorkoutsCount,
}) => {
  const hasCalorieTarget = calorieTargetKcal != null && calorieTargetKcal > 0;
  const calPct = hasCalorieTarget
    ? Math.min(100, Math.max(0, Math.round((caloriesConsumed / calorieTargetKcal) * 100)))
    : 0;
  const hasProteinTarget = proteinTargetG != null && proteinTargetG > 0;
  const proteinPct = hasProteinTarget
    ? Math.min(100, Math.max(0, Math.round((proteinConsumedG / proteinTargetG) * 100)))
    : 0;

  let nextTitle = "All steps logged";
  let nextCtaLabel = "Progress";
  let nextTo = "/progress";
  if (!hasTodayCheckIn) {
    nextTitle = "Morning check-in";
    nextCtaLabel = "Recover";
    nextTo = "/recover";
  } else if (!equipmentConfirmed) {
    nextTitle = "Confirm equipment";
    nextCtaLabel = "Setup";
    nextTo = "/profile?step=equipment";
  } else if (todayWorkoutsCount === 0) {
    nextTitle = "Planned training";
    nextCtaLabel = "Train";
    nextTo = "/train";
  }

  return (
    <section
      aria-label="Daily telemetry summary"
      className="border-y border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]"
    >
      {/* 1. Readiness Cell */}
      <div
        data-testid="today-readiness-card"
        className="py-4 sm:pr-5 flex flex-col justify-between gap-2 min-w-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">Readiness</span>
          {hasTodayCheckIn && readiness && (
            <ProvenanceDot compact provenance={readiness.provenance} />
          )}
        </div>

        {hasTodayCheckIn && readiness ? (
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-3xl font-bold text-white tabular-nums leading-none">
                <CountUp value={readiness.readinessScore} />
              </span>
              <span className="text-xs text-slate-500 font-mono">/ 100</span>
              <span className="text-xs font-semibold text-athloniq-lime">
                {readiness.status}
              </span>
            </div>
            <Link
              to="/recover"
              className="inline-flex items-center min-h-[44px] text-xs font-medium text-slate-300 hover:text-athloniq-lime transition-colors"
            >
              Recovery log
            </Link>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-display text-2xl font-bold text-slate-500 tabular-nums leading-none">
                —
              </div>
              <div className="text-xs text-slate-400 mt-1">No check-in yet</div>
            </div>
            <Link
              to="/recover"
              className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-athloniq-lime hover:underline shrink-0"
            >
              Check in
            </Link>
          </div>
        )}
      </div>

      {/* 2. Fuel Cell */}
      <div className="py-4 sm:px-5 flex flex-col justify-between gap-2.5 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-400">Fuel</span>
          {hasCalorieTarget && (
            <ProvenanceDot compact provenance={calorieProvenance} />
          )}
        </div>

        {hasCalorieTarget ? (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 flex-wrap text-sm tabular-nums">
              <span className="font-semibold text-white">
                {Math.round(caloriesConsumed).toLocaleString()}
                <span className="text-slate-400 font-normal">
                  {" "}
                  / {Math.round(calorieTargetKcal).toLocaleString()} kcal
                </span>
              </span>
              {hasProteinTarget && (
                <span className="text-xs text-slate-400">
                  {Math.round(proteinConsumedG)} / {Math.round(proteinTargetG)} g protein
                </span>
              )}
            </div>

            {/* Crisp segmented track: energy (lime) + protein (emerald) */}
            <div
              className="h-1.5 w-full rounded-full bg-athloniq-well overflow-hidden grid grid-cols-2 gap-0.5"
              aria-hidden="true"
            >
              <div className="h-full bg-white/[0.04] overflow-hidden rounded-l-full">
                <div
                  className="h-full bg-athloniq-lime transition-all duration-300"
                  style={{ width: `${calPct}%` }}
                />
              </div>
              <div className="h-full bg-white/[0.04] overflow-hidden rounded-r-full">
                <div
                  className="h-full bg-athloniq-emerald transition-all duration-300"
                  style={{ width: `${hasProteinTarget ? proteinPct : 0}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">Calorie target not set</span>
            <Link
              to="/profile?step=biometrics"
              className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-athloniq-lime hover:underline shrink-0"
            >
              Set calorie target
            </Link>
          </div>
        )}
      </div>

      {/* 3. Up Next Cell */}
      <div className="py-4 sm:pl-5 flex flex-col justify-between gap-2 min-w-0">
        <span className="text-xs font-medium text-slate-400">Up next</span>
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-semibold text-white truncate">
            Next: {nextTitle}
          </div>
          <Link
            to={nextTo}
            className="inline-flex items-center gap-1 min-h-[44px] px-2 text-xs font-semibold text-slate-300 hover:text-athloniq-lime transition-colors shrink-0"
          >
            <span>{nextCtaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};
