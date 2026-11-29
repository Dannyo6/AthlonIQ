import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ProvenanceDot } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { AdherenceStrip } from "@/components/charts/AdherenceStrip";
import { Sparkline } from "@/components/charts/Sparkline";
import { useAthloniqState } from "@/hooks/useAthloniqState";
import {
  calculateBmi,
  calculateDailyNutritionTotals,
  calculateWeightTrend,
  evaluateLeanBulkCalibration,
  evaluateMultisportFatigue,
} from "@/lib/calculations";
import { calculateWeeklyConsistency } from "@/lib/weeklyConsistency";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Play,
} from "lucide-react";
import { DashboardHeader } from "./components/DashboardHeader";
import { HeroStrip } from "./components/HeroStrip";
import { ReadinessStrip } from "./components/ReadinessStrip";
import { MoreAccordion } from "./components/MoreAccordion";

interface DashboardViewProps {
  onNavigate: (tab: string) => void;
}

const MEAL_SLOTS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snacks", label: "Snacks" },
] as const;

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    profile,
    equipment,
    goals,
    updateGoals,
    todayCheckIn,
    hasTodayCheckIn,
    readiness,
    submitCheckIn,
    foodEntries,
    getFoodEntriesForDate,
    workoutSessions,
    activitySessions,
    bodyMetrics,
    preferences,
    isDemoFixtureActive,
    loadDemoFixture,
    resetDemoFixture,
  } = useAthloniqState();

  const [appliedTargetNotice, setAppliedTargetNotice] = useState<string | null>(null);

  const today = useMemo(() => new Date().toISOString().split("T")[0], []);

  const todayFood = useMemo(
    () => getFoodEntriesForDate(today),
    [getFoodEntriesForDate, today, foodEntries]
  );

  const dailyNutrition = useMemo(
    () => calculateDailyNutritionTotals(todayFood),
    [todayFood]
  );

  const slotCalories = useMemo(() => {
    const totals: Record<string, number> = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snacks: 0,
    };
    for (const entry of todayFood) {
      const isConf =
        entry.is_confirmed !== undefined ? Boolean(entry.is_confirmed) : Boolean(entry.isConfirmed);
      if (!isConf) continue;
      const rawSlot = (entry.mealSlot || "").toLowerCase();
      const normalized = rawSlot === "snack" || rawSlot === "snacks" ? "snacks" : rawSlot;
      if (normalized in totals) {
        totals[normalized] += entry.caloriesKcal * entry.quantity;
      }
    }
    return totals;
  }, [todayFood]);

  const todayWorkouts = useMemo(
    () => workoutSessions.filter((s) => s.loggedDate === today),
    [workoutSessions, today]
  );

  const completedSession = todayWorkouts[0] ?? null;
  const completedSetsCount = completedSession
    ? completedSession.sets.filter((s) => s.isCompleted).length
    : 0;
  const totalVolumeKg = completedSession
    ? completedSession.sets
        .filter((s) => s.isCompleted && !s.isBodyweight)
        .reduce((sum, s) => sum + s.reps * s.loadKg, 0)
    : 0;

  const weightTrend = useMemo(() => {
    return calculateWeightTrend(bodyMetrics);
  }, [bodyMetrics]);

  const latestWeight = useMemo(() => {
    if (bodyMetrics.length === 0) return null;
    return [...bodyMetrics].sort((a, b) => b.loggedDate.localeCompare(a.loggedDate))[0];
  }, [bodyMetrics]);

  const todayWeighIn = latestWeight?.loggedDate === today ? latestWeight : null;

  const sparklinePoints = useMemo(() => {
    if (weightTrend.status !== "ok") return [];
    return weightTrend.entries.map((e) => ({
      date: e.logged_date,
      value: e.weight_kg,
      formattedValue: `${e.weight_kg.toFixed(1)} kg`,
    }));
  }, [weightTrend]);

  const weeklyConsistency = useMemo(
    () =>
      calculateWeeklyConsistency(workoutSessions, profile.trainingDaysPerWeek, {
        timezone: preferences?.timezone,
        today,
      }),
    [workoutSessions, profile.trainingDaysPerWeek, preferences?.timezone, today]
  );

  const bmi = useMemo(() => {
    return calculateBmi(
      latestWeight ? latestWeight.weightKg : profile.weightKg,
      profile.heightCm
    );
  }, [latestWeight, profile.weightKg, profile.heightCm]);

  const unconfirmedEquipmentCount = useMemo(() => {
    return equipment.filter((i) => !i.isConfirmed).length;
  }, [equipment]);

  // Phase 5: 14-Day Lean-Bulk Energy Calibrator
  const leanBulkCalibration = useMemo(() => {
    const now = new Date();
    const cutoff14d = new Date(now);
    cutoff14d.setDate(cutoff14d.getDate() - 14);

    const daysMap: Record<string, number> = {};
    foodEntries.forEach((e) => {
      const isConf =
        e.is_confirmed !== undefined ? Boolean(e.is_confirmed) : Boolean(e.isConfirmed);
      if (isConf && new Date(e.loggedDate) >= cutoff14d) {
        daysMap[e.loggedDate] = (daysMap[e.loggedDate] || 0) + e.caloriesKcal * e.quantity;
      }
    });

    const loggedNutritionDays = Object.keys(daysMap).length;
    const dayCals = Object.values(daysMap);
    const avgConfirmedIntake =
      dayCals.length > 0 ? Math.round(dayCals.reduce((a, b) => a + b, 0) / dayCals.length) : null;

    const recentWeighIns = bodyMetrics
      .filter((m) => new Date(m.loggedDate) >= cutoff14d)
      .map((m) => ({ loggedDate: m.loggedDate, weightKg: m.weightKg }))
      .sort((a, b) => a.loggedDate.localeCompare(b.loggedDate));

    const waistEntries = bodyMetrics
      .filter((m) => m.waistCm != null && new Date(m.loggedDate) >= cutoff14d)
      .sort((a, b) => a.loggedDate.localeCompare(b.loggedDate));
    const waistStart = waistEntries.length > 0 ? waistEntries[0].waistCm : null;
    const waistCurrent =
      waistEntries.length > 0 ? waistEntries[waistEntries.length - 1].waistCm : null;

    return evaluateLeanBulkCalibration(
      goals.calorieTargetKcal,
      loggedNutritionDays,
      avgConfirmedIntake,
      recentWeighIns,
      waistStart,
      waistCurrent
    );
  }, [goals.calorieTargetKcal, foodEntries, bodyMetrics]);

  // Phase 5: Multi-Sport Fatigue Advisory
  const { fatigueAdvisory, hasWeeklyActivity } = useMemo(() => {
    const now = new Date();
    const cutoff7d = new Date(now);
    cutoff7d.setDate(cutoff7d.getDate() - 7);

    const gymSessions7d = workoutSessions.filter((s) => new Date(s.loggedDate) >= cutoff7d).length;
    const recentActivities7d = activitySessions.filter((s) => new Date(s.loggedDate) >= cutoff7d);
    const badmintonMinutes7d = recentActivities7d
      .filter((s) => s.activityType === "badminton")
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const runningKm7d = recentActivities7d
      .filter((s) => s.activityType === "running" && s.distanceKm)
      .reduce((sum, s) => sum + (s.distanceKm || 0), 0);

    return {
      fatigueAdvisory: evaluateMultisportFatigue(
        gymSessions7d,
        badmintonMinutes7d,
        runningKm7d,
        hasTodayCheckIn && todayCheckIn ? todayCheckIn.sleepHours : null,
        hasTodayCheckIn && todayCheckIn ? todayCheckIn.soreness : null,
        hasTodayCheckIn && todayCheckIn ? todayCheckIn.fatigue : null
      ),
      hasWeeklyActivity: gymSessions7d > 0 || recentActivities7d.length > 0,
    };
  }, [workoutSessions, activitySessions, todayCheckIn, hasTodayCheckIn]);

  const handleApplyCalibratedTarget = () => {
    if (leanBulkCalibration.new_calorie_target_kcal) {
      updateGoals({
        calorieTargetKcal: leanBulkCalibration.new_calorie_target_kcal,
        calorieProvenance: "user_confirmed",
      });
      setAppliedTargetNotice(
        `Caloric target updated to ${leanBulkCalibration.new_calorie_target_kcal} kcal/day upon athlete confirmation.`
      );
      setTimeout(() => setAppliedTargetNotice(null), 5000);
    }
  };

  // Enforce at most 1 raised surface on /today: Morning check-in when unlogged, else Training when unlogged
  const readinessRaised = !hasTodayCheckIn;
  const trainingRaised = hasTodayCheckIn && todayWorkouts.length === 0;
  const mealsLogged = dailyNutrition.confirmedTotals.caloriesKcal > 0;
  const trainingDone = todayWorkouts.length > 0;
  const trainingScope = profile.trainingScope ?? [];

  return (
    <div className="space-y-6 max-w-[1120px] w-full mx-auto">
      {/* Quiet Inline Onboarding / Equipment Setup Bar */}
      {(!profile.onboardingCompleted || !profile.equipmentConfirmed) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] motion-enter">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-200">
              {!profile.onboardingCompleted
                ? `Finish profile setup (${profile.onboardingStep || 1}/5) to personalize calorie and training targets.`
                : "Gym equipment setup needs confirmation to unlock weight suggestions."}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 min-h-[44px] text-xs tactile-press self-start sm:self-auto"
            onClick={() =>
              onNavigate(
                !profile.onboardingCompleted
                  ? "profile?step=biometrics"
                  : "profile?step=equipment"
              )
            }
          >
            <span>
              {!profile.onboardingCompleted ? "Resume Onboarding" : "Confirm Equipment"}
            </span>
            <ChevronRight className="h-3.5 w-3.5 ml-1" aria-hidden="true" />
          </Button>
        </div>
      )}

      {/* Applied Target Alert */}
      {appliedTargetNotice && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2 motion-enter"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{appliedTargetNotice}</span>
        </div>
      )}

      {/* 1. Editorial Page Header */}
      <DashboardHeader
        fullName={profile.fullName}
        isDemoFixtureActive={isDemoFixtureActive}
        onLoadDemoFixture={loadDemoFixture}
        onResetDemoFixture={resetDemoFixture}
      />

      {/* 2. One-Row Hairline-Divided Telemetry Hero Strip */}
      <HeroStrip
        hasTodayCheckIn={hasTodayCheckIn}
        readiness={readiness}
        caloriesConsumed={dailyNutrition.confirmedTotals.caloriesKcal}
        calorieTargetKcal={goals.calorieTargetKcal}
        calorieProvenance={goals.calorieProvenance}
        proteinConsumedG={dailyNutrition.confirmedTotals.proteinG}
        proteinTargetG={goals.proteinTargetG}
        equipmentConfirmed={Boolean(profile.equipmentConfirmed)}
        todayWorkoutsCount={todayWorkouts.length}
      />

      {/* 3. Main Run-of-the-Day Ledger + Right Weekly Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8 lg:gap-10 pt-1 items-start">
        {/* Left: Chronological Daily Timeline */}
        <section aria-label="Today's run-of-the-day timeline" className="min-w-0">
          <div className="relative pl-8 before:content-[''] before:absolute before:left-[9px] before:top-3 before:bottom-3 before:w-px before:bg-white/[0.09]">
            {/* Checkpoint 1: Morning check-in */}
            <div className="relative pb-5 border-b border-athloniq-border">
              <span
                className={`absolute -left-8 top-1.5 h-5 w-5 rounded-full flex items-center justify-center ${
                  hasTodayCheckIn
                    ? "bg-athloniq-emerald text-slate-950"
                    : "bg-athloniq-lime ring-4 ring-athloniq-lime/20"
                }`}
                aria-hidden="true"
              >
                {hasTodayCheckIn ? (
                  <Check className="h-3 w-3 stroke-[3]" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-athloniq-dark" />
                )}
              </span>

              <ReadinessStrip
                hasTodayCheckIn={hasTodayCheckIn}
                readiness={readiness}
                todayCheckIn={todayCheckIn}
                onSubmitCheckIn={submitCheckIn}
                isHighlighted={readinessRaised}
              />
            </div>

            {/* Checkpoint 2: Meals */}
            <div className="relative py-5 border-b border-athloniq-border">
              <span
                className={`absolute -left-8 top-5 h-5 w-5 rounded-full flex items-center justify-center ${
                  mealsLogged
                    ? "bg-athloniq-emerald text-slate-950"
                    : "bg-athloniq-dark border-2 border-slate-600"
                }`}
                aria-hidden="true"
              >
                {mealsLogged && <Check className="h-3 w-3 stroke-[3]" />}
              </span>

              <div
                data-surface="flat"
                className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-white">Meals</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      {Math.round(dailyNutrition.confirmedTotals.caloriesKcal)} kcal •{" "}
                      {Math.round(dailyNutrition.confirmedTotals.proteinG)} g protein
                    </span>
                    {dailyNutrition.unconfirmedEstimates.entryCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                        <span>{dailyNutrition.unconfirmedEstimates.entryCount} awaiting confirmation</span>
                        <ProvenanceDot compact provenance="ai_estimated" />
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {MEAL_SLOTS.map((slot) => (
                      <div key={slot.key} className="flex items-baseline justify-between gap-2 py-1 pr-2 border-b border-white/[0.05] sm:border-b-0">
                        <span className="text-slate-400">{slot.label}</span>
                        <span className="font-mono text-slate-200 tabular-nums">
                          {slotCalories[slot.key] > 0
                            ? `${Math.round(slotCalories[slot.key])} kcal`
                            : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to="/fuel"
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-xl border border-athloniq-border hover:border-athloniq-lime/40 text-xs font-semibold text-slate-200 hover:text-athloniq-lime transition-colors shrink-0 self-start"
                >
                  Add
                </Link>
              </div>
            </div>

            {/* Checkpoint 3: Training */}
            <div className="relative py-5 border-b border-athloniq-border">
              <span
                className={`absolute -left-8 top-6 h-5 w-5 rounded-full flex items-center justify-center ${
                  trainingDone
                    ? "bg-athloniq-emerald text-slate-950"
                    : trainingRaised
                    ? "bg-athloniq-lime ring-4 ring-athloniq-lime/20"
                    : "bg-athloniq-dark border-2 border-slate-600"
                }`}
                aria-hidden="true"
              >
                {trainingDone ? (
                  <Check className="h-3 w-3 stroke-[3]" />
                ) : trainingRaised ? (
                  <span className="h-2 w-2 rounded-full bg-athloniq-dark" />
                ) : null}
              </span>

              <div
                data-surface={trainingRaised ? "raised" : "flat"}
                className={
                  trainingRaised
                    ? "rounded-xl bg-athloniq-card border border-athloniq-lime/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    : "flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                }
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white">Training</span>
                    {!profile.equipmentConfirmed && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Confirm your equipment</span>
                      </span>
                    )}
                  </div>

                  {!profile.equipmentConfirmed ? (
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {unconfirmedEquipmentCount > 0
                        ? `${unconfirmedEquipmentCount} home gym item(s) are unconfirmed. Confirm what you have available to unlock weight suggestions.`
                        : "Confirm your home gym equipment setup to unlock planned workout sessions."}
                    </p>
                  ) : trainingDone && completedSession ? (
                    <div className="text-xs text-slate-300 space-y-0.5">
                      <div className="font-medium text-white">{completedSession.title}</div>
                      <div className="font-mono text-slate-400 tabular-nums">
                        {completedSetsCount} sets completed • {totalVolumeKg.toLocaleString()} kg lifted
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-xs text-slate-300">
                        {trainingScope.length > 0
                          ? `Planned rotation: ${trainingScope.join(" / ").toUpperCase()}`
                          : "Ready for your next training session."}
                      </div>
                      {profile.trainingDaysPerWeek != null && (
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          Split target: {profile.trainingDaysPerWeek} days / week
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!profile.equipmentConfirmed ? (
                  <Link
                    to="/profile?step=equipment"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-semibold text-amber-200 border border-amber-500/40 hover:border-amber-400 transition-colors shrink-0 self-start sm:self-auto"
                  >
                    <span>Confirm your equipment</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                ) : trainingDone ? (
                  <Link
                    to="/train"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-athloniq-border hover:border-athloniq-lime/40 text-xs font-semibold text-slate-200 hover:text-athloniq-lime transition-colors shrink-0 self-start sm:self-auto"
                  >
                    <span>View logs</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    to="/train"
                    className={`tactile-press inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-bold shrink-0 self-start sm:self-auto ${
                      trainingRaised
                        ? "text-slate-950 bg-athloniq-lime hover:bg-athloniq-lime-hover shadow-glow-lime"
                        : "text-slate-200 border border-athloniq-border hover:border-athloniq-lime/40"
                    }`}
                  >
                    <Play
                      className={`h-3.5 w-3.5 shrink-0 ${trainingRaised ? "fill-slate-950" : ""}`}
                      aria-hidden="true"
                    />
                    <span>Start</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Checkpoint 4: Weigh-in (optional) */}
            <div className="relative pt-5 pb-2">
              <span
                className={`absolute -left-8 top-5 h-5 w-5 rounded-full flex items-center justify-center ${
                  todayWeighIn
                    ? "bg-athloniq-emerald text-slate-950"
                    : "bg-athloniq-dark border-2 border-slate-600"
                }`}
                aria-hidden="true"
              >
                {todayWeighIn && <Check className="h-3 w-3 stroke-[3]" />}
              </span>

              <div
                data-surface="flat"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">Weigh-in</span>
                    <span className="text-xs text-slate-500">(optional)</span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    {latestWeight
                      ? `Latest: ${latestWeight.weightKg.toFixed(1)} kg (${latestWeight.loggedDate})`
                      : "No weigh-in logged"}
                  </p>
                </div>

                <Link
                  to="/progress"
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-xl border border-athloniq-border hover:border-athloniq-lime/40 text-xs font-semibold text-slate-200 hover:text-athloniq-lime transition-colors shrink-0 self-start sm:self-auto"
                >
                  Log
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Hairline Weekly Context Rail */}
        <aside
          aria-label="Weekly context"
          className="space-y-6 lg:border-l lg:border-athloniq-border lg:pl-8 min-w-0"
        >
          {/* This week */}
          <section className="space-y-3 pb-5 border-b border-athloniq-border">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">This week</h2>
              <span className="text-xs font-mono text-slate-300 tabular-nums">
                {weeklyConsistency.isTargetSet
                  ? `${weeklyConsistency.uniqueDaysLogged} / ${weeklyConsistency.trainingDaysTarget} sessions`
                  : "Target not set"}
              </span>
            </div>

            {!weeklyConsistency.isTargetSet ? (
              <AdherenceStrip
                days={[]}
                targetDays={null}
                emptyTitle="Weekly frequency not set"
                emptyMessage="Set training days per week in Profile to track weekly adherence."
              />
            ) : (
              <AdherenceStrip
                days={weeklyConsistency.days}
                targetDays={weeklyConsistency.trainingDaysTarget}
                ariaLabel="Weekly training adherence (Monday through Sunday)"
              />
            )}
          </section>

          {/* Weight trend */}
          <section className="space-y-3 pb-5 border-b border-athloniq-border">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-white">Weight trend</h2>
                {weightTrend.status === "ok" && (
                  <ProvenanceDot compact provenance="calculated_estimate" />
                )}
              </div>
              {weightTrend.status === "ok" && weightTrend.weeklyDeltaKg != null ? (
                <span className="text-xs font-mono text-slate-300 tabular-nums">
                  {weightTrend.weeklyDeltaKg >= 0 ? "+" : ""}
                  {weightTrend.weeklyDeltaKg.toFixed(2)} kg/wk
                </span>
              ) : (
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {bodyMetrics.length}/3 logged
                </span>
              )}
            </div>

            {weightTrend.status !== "ok" ? (
              <div className="space-y-1.5">
                <div className="text-sm font-medium text-slate-200">Need 3 weigh-ins</div>
                <p className="text-xs text-slate-400">
                  {bodyMetrics.length}/3 weigh-ins logged. Record 3 entries to view your 7-day average trend.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <Sparkline
                  points={sparklinePoints}
                  minPoints={3}
                  unit="kg"
                  ariaLabel="Weight trend sparkline"
                  legendLabel="Weight progression"
                  tone="lime"
                />
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-slate-400">7-Day Rolling Avg:</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {weightTrend.rolling7dKg?.toFixed(2) ?? "—"} kg
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Weekly insights accordions */}
          <MoreAccordion
            leanBulkCalibration={leanBulkCalibration}
            fatigueAdvisory={fatigueAdvisory}
            hasWeeklyActivity={hasWeeklyActivity}
            bmi={bmi}
            latestWeight={latestWeight}
            heightCm={profile.heightCm}
            equipmentConfirmed={profile.equipmentConfirmed}
            unconfirmedEquipmentCount={unconfirmedEquipmentCount}
            trainingScope={profile.trainingScope}
            onApplyCalibratedTarget={handleApplyCalibratedTarget}
            onNavigate={onNavigate}
          />
        </aside>
      </div>
    </div>
  );
};
