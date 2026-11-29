import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Flame,
  Zap,
  Scale,
  Dumbbell,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import type { LeanBulkCalibrationResult, FatigueAdvisoryResult, BodyMetric } from "@/types";
import type { BmiResult } from "@/lib/calculations";

interface MoreAccordionProps {
  leanBulkCalibration: LeanBulkCalibrationResult;
  fatigueAdvisory: FatigueAdvisoryResult;
  hasWeeklyActivity?: boolean;
  bmi: BmiResult;
  latestWeight: BodyMetric | null;
  heightCm?: number | null;
  equipmentConfirmed: boolean;
  unconfirmedEquipmentCount: number;
  trainingScope?: string[];
  onApplyCalibratedTarget: () => void;
  onNavigate?: (tab: string) => void;
}

export const MoreAccordion: React.FC<MoreAccordionProps> = ({
  leanBulkCalibration,
  fatigueAdvisory,
  hasWeeklyActivity,
  bmi,
  latestWeight,
  heightCm,
  equipmentConfirmed,
  unconfirmedEquipmentCount,
  trainingScope = [],
  onApplyCalibratedTarget,
  onNavigate,
}) => {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    calibrator: false,
    fatigue: false,
    biometrics: false,
    equipment: false,
  });

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasWorkloadSessions =
    hasWeeklyActivity ??
    (fatigueAdvisory.gym_sessions_7d > 0 ||
      fatigueAdvisory.badminton_minutes_7d > 0 ||
      fatigueAdvisory.running_km_7d > 0);

  return (
    <section aria-label="Training and body insights" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-slate-400">Weekly insights</h3>
        <span className="text-[11px] text-slate-500 font-mono tabular-nums">4 metrics</span>
      </div>

      <div className="divide-y divide-athloniq-border border-y border-athloniq-border">
        {/* Accordion 1: Weekly Workload Balance */}
        <div>
          <button
            type="button"
            aria-expanded={openSections.fatigue}
            aria-controls="more-panel-fatigue"
            onClick={() => toggleSection("fatigue")}
            className="tactile-press w-full min-h-[44px] py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Zap className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-white truncate">
                  Weekly Workload Balance
                </h4>
                <p className="text-[11px] text-slate-400 truncate">
                  Gym, badminton &amp; running load
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hasWorkloadSessions ? (
                <Badge
                  variant={
                    fatigueAdvisory.status === "optimal"
                      ? "lime"
                      : fatigueAdvisory.status === "moderate_strain"
                      ? "emerald"
                      : "rose"
                  }
                >
                  {fatigueAdvisory.status.toUpperCase().replace("_", " ")}
                </Badge>
              ) : (
                <Badge variant="neutral">No sessions</Badge>
              )}
              {openSections.fatigue ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {openSections.fatigue && (
            <div
              id="more-panel-fatigue"
              className="pb-3.5 pt-1 space-y-2.5 motion-enter"
            >
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="surface-well p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Gym</div>
                  <div className="text-xs font-bold font-mono text-white mt-0.5 tabular-nums">
                    {fatigueAdvisory.gym_sessions_7d} sets/wk
                  </div>
                </div>
                <div className="surface-well p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Badminton</div>
                  <div className="text-xs font-bold font-mono text-white mt-0.5 tabular-nums">
                    {fatigueAdvisory.badminton_minutes_7d.toFixed(0)} min
                  </div>
                </div>
                <div className="surface-well p-2 rounded-lg">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Running</div>
                  <div className="text-xs font-bold font-mono text-white mt-0.5 tabular-nums">
                    {fatigueAdvisory.running_km_7d.toFixed(1)} km
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {hasWorkloadSessions
                  ? fatigueAdvisory.explanation
                  : "No workouts or activities logged in the last 7 days. Log a gym session, run, or badminton match to calculate workload balance."}
              </p>

              <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>Workload advisory only; not a clinical injury risk calculation.</span>
              </div>
            </div>
          )}
        </div>

        {/* Accordion 2: 14-Day Lean-Bulk Calibrator */}
        <div>
          <button
            type="button"
            aria-expanded={openSections.calibrator}
            aria-controls="more-panel-calibrator"
            onClick={() => toggleSection("calibrator")}
            className="tactile-press w-full min-h-[44px] py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Flame className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-white truncate">
                  14-Day Lean-Bulk Calibrator
                </h4>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {leanBulkCalibration.observation_days_logged}/10 days •{" "}
                  {leanBulkCalibration.observation_weigh_ins}/4 weigh-ins
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge
                variant={
                  leanBulkCalibration.status === "on_track"
                    ? "lime"
                    : leanBulkCalibration.status === "increase_surplus"
                    ? "emerald"
                    : leanBulkCalibration.status === "trim_surplus"
                    ? "amber"
                    : "neutral"
                }
              >
                {leanBulkCalibration.status.toUpperCase().replace("_", " ")}
              </Badge>
              {openSections.calibrator ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {openSections.calibrator && (
            <div
              id="more-panel-calibrator"
              className="pb-3.5 pt-1 space-y-2.5 motion-enter"
            >
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="surface-well p-2.5 rounded-lg">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">
                    Target Corridor
                  </span>
                  <div className="text-xs font-mono font-bold text-white mt-0.5 tabular-nums">
                    +0.10 to +0.25 kg/wk
                  </div>
                </div>
                <div className="surface-well p-2.5 rounded-lg">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">
                    Weekly Delta
                  </span>
                  <div className="text-xs font-mono font-bold text-white mt-0.5 tabular-nums">
                    {leanBulkCalibration.weekly_delta_kg != null
                      ? `${leanBulkCalibration.weekly_delta_kg > 0 ? "+" : ""}${leanBulkCalibration.weekly_delta_kg.toFixed(2)} kg/wk`
                      : "Calibrating…"}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {leanBulkCalibration.explanation}
              </p>

              {(leanBulkCalibration.status === "increase_surplus" ||
                leanBulkCalibration.status === "trim_surplus") && (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full min-h-[44px] tactile-press"
                  onClick={onApplyCalibratedTarget}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Confirm &amp; Apply Target ({leanBulkCalibration.new_calorie_target_kcal} kcal)
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Accordion 3: Body Measurements */}
        <div>
          <button
            type="button"
            aria-expanded={openSections.biometrics}
            aria-controls="more-panel-biometrics"
            onClick={() => toggleSection("biometrics")}
            className="tactile-press w-full min-h-[44px] py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Scale className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-white truncate">Body Measurements</h4>
                <p className="text-[11px] text-slate-400 truncate">Weight, height &amp; BMI</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {latestWeight ? `${latestWeight.weightKg.toFixed(1)} kg` : "Not logged"}
              </span>
              {openSections.biometrics ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {openSections.biometrics && (
            <div
              id="more-panel-biometrics"
              className="pb-3.5 pt-1 space-y-2.5 motion-enter"
            >
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="surface-well p-2.5 rounded-lg">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">
                    {latestWeight ? `Weight (${latestWeight.loggedDate})` : "Body Weight"}
                  </span>
                  <div className="text-sm font-bold text-white font-mono mt-0.5 tabular-nums">
                    {latestWeight?.weightKg != null ? `${latestWeight.weightKg.toFixed(1)} kg` : "Not set"}
                  </div>
                </div>
                <div className="surface-well p-2.5 rounded-lg">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase">Height</span>
                  <div className="text-sm font-bold text-white font-mono mt-0.5 tabular-nums">
                    {heightCm != null ? `${heightCm} cm` : "Not set"}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-300 flex items-center justify-between gap-2">
                <span className="font-mono tabular-nums">BMI: {bmi.bmi} kg/m²</span>
                <span className="text-[10px] text-slate-400">Screening metric only</span>
              </div>

              <Link
                to="/progress"
                onClick={() => onNavigate?.("progress")}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-athloniq-lime hover:underline"
              >
                <span>Open Progress Analytics</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        {/* Accordion 4: Training & Equipment */}
        <div>
          <button
            type="button"
            aria-expanded={openSections.equipment}
            aria-controls="more-panel-equipment"
            onClick={() => toggleSection("equipment")}
            className="tactile-press w-full min-h-[44px] py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Dumbbell className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-white truncate">
                  Training &amp; Equipment
                </h4>
                <p className="text-[11px] text-slate-400 truncate">Home gym setup</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-mono font-semibold ${
                  equipmentConfirmed ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                {equipmentConfirmed ? "Confirmed" : "Needs confirmation"}
              </span>
              {openSections.equipment ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          </button>

          {openSections.equipment && (
            <div
              id="more-panel-equipment"
              className="pb-3.5 pt-1 space-y-2.5 motion-enter"
            >
              <p className="text-xs text-slate-300">
                {equipmentConfirmed
                  ? "Confirmed gym equipment active for personalized load suggestions."
                  : `${unconfirmedEquipmentCount} home gym item(s) awaiting confirmation.`}
              </p>

              {trainingScope.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {trainingScope.map((scope, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-athloniq-surface border border-athloniq-border text-[10px] font-mono text-slate-300 uppercase"
                    >
                      {scope}
                    </span>
                  ))}
                </div>
              )}

              <Link
                to="/train"
                onClick={() => onNavigate?.("train")}
                className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-athloniq-lime hover:underline"
              >
                <span>Open Training Hub</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
