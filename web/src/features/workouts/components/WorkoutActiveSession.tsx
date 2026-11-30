import React from "react";
import { Button } from "@/components/ui/Button";
import { ClickSpark } from "@/components/ui/ClickSpark";
import { LoadStepper } from "@/components/ui/LoadStepper";
import {
  EquipmentItem,
  UserProfile,
  ExerciseSet,
  ProgressionSuggestion,
} from "@/types";
import { SessionExercise } from "../constants";
import { WorkoutProgressionSuggestion } from "./WorkoutProgressionSuggestion";
import { gatedProgressionSuggestion } from "@/lib/calculations";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Star,
  Timer,
  X,
} from "lucide-react";

export interface WorkoutActiveSessionProps {
  sessionTitle: string;
  onSessionTitleChange: (title: string) => void;
  sessionStartTime: Date | null;
  sessionExercises: SessionExercise[];
  sessionRpe: number | null;
  onSessionRpeChange: (rpe: number | null) => void;
  sessionNotes: string;
  onSessionNotesChange: (notes: string) => void;
  // Rest timer
  restTimer: number;
  restRunning: boolean;
  restPreset: 60 | 90 | 120;
  onStartRestTimer: (seconds: number) => void;
  onAdjustRestTimer: (delta: number) => void;
  onToggleRestRunning: () => void;
  onResetRestTimer: () => void;
  onSelectRestPreset: (preset: 60 | 90 | 120) => void;
  // Sets management
  onAddSet: (exerciseId: string) => void;
  onUpdateSet: (
    exerciseId: string,
    setIndex: number,
    update: Partial<ExerciseSet>
  ) => void;
  onRemoveSet: (exerciseId: string, setIndex: number) => void;
  onMoveExercise?: (index: number, direction: -1 | 1) => void;
  // Actions
  onFinishSession: () => void;
  onBrowseTemplates: () => void;
  // Progression gate context
  equipment: EquipmentItem[];
  profile: Partial<UserProfile>;
  readiness?: { status: string; readinessScore?: number } | null;
}

export const WorkoutActiveSession: React.FC<WorkoutActiveSessionProps> = ({
  sessionTitle,
  onSessionTitleChange,
  sessionStartTime,
  sessionExercises,
  sessionRpe,
  onSessionRpeChange,
  sessionNotes,
  onSessionNotesChange,
  restTimer,
  restRunning,
  restPreset,
  onStartRestTimer,
  onAdjustRestTimer,
  onToggleRestRunning,
  onResetRestTimer,
  onSelectRestPreset,
  onAddSet,
  onUpdateSet,
  onRemoveSet,
  onMoveExercise,
  onFinishSession,
  onBrowseTemplates,
  equipment,
  profile,
  readiness,
}) => {
  if (sessionExercises.length === 0) {
    return (
      <div className="border-y border-athloniq-border py-12 text-center text-slate-400 space-y-3">
        <p className="text-sm">Choose a template or start a custom session.</p>
        <Button
          variant="outline"
          className="min-h-[44px]"
          onClick={onBrowseTemplates}
        >
          Browse Templates
        </Button>
      </div>
    );
  }

  const freeWeights = equipment.find((e) => e.itemKey === "free_weights_70kg");

  const getEquipmentConfig = (ex: SessionExercise) => {
    const item = ex.equipmentKey
      ? equipment.find((e) => e.itemKey === ex.equipmentKey)
      : freeWeights;
    const isConfirmed =
      Boolean(profile.equipmentConfirmed) && Boolean(item?.isConfirmed);
    return {
      item,
      maxLoadKg: item?.maxLoadKg ?? null,
      minIncrementKg: isConfirmed ? item?.minIncrementKg ?? null : null,
      isConfirmed,
    };
  };

  const getProgressionSuggestion = (
    ex: SessionExercise
  ): ProgressionSuggestion | null => {
    if (ex.sets.length === 0) return null;
    const completed = ex.sets.filter((s) => s.isCompleted);
    if (completed.length === 0) return null;

    const eqCfg = getEquipmentConfig(ex);
    const validReadiness: "Prime" | "Moderate" | "Recover" =
      readiness?.status === "Prime" ||
      readiness?.status === "Moderate" ||
      readiness?.status === "Recover"
        ? readiness.status
        : "Moderate";

    return gatedProgressionSuggestion(
      eqCfg.maxLoadKg,
      eqCfg.item?.minIncrementKg ?? null,
      eqCfg.isConfirmed,
      completed.map((s) => ({
        reps: s.reps,
        loadKg: s.loadKg,
        rpe: s.rpe,
        isBodyweight: s.isBodyweight,
      })),
      ex.targetRepsMax,
      ex.exerciseName,
      validReadiness
    );
  };

  const restFormatted = `${Math.floor(restTimer / 60)}:${String(
    restTimer % 60
  ).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      {/* Single Raised Control Bar: Session Title & Rest Timer */}
      <div
        data-surface="raised"
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl bg-athloniq-card border border-athloniq-border"
      >
        <div className="flex-1 min-w-0">
          <input
            aria-label="Session title"
            value={sessionTitle}
            onChange={(e) => onSessionTitleChange(e.target.value)}
            className="w-full min-h-[44px] bg-transparent font-display text-2xl font-bold text-white focus:outline-none border-b border-transparent focus:border-athloniq-lime/40"
            placeholder="Session Title"
          />
          <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {sessionStartTime
                ? `Started ${sessionStartTime.toLocaleTimeString()}`
                : "Not started"}
            </span>
          </div>
        </div>

        {/* Rest Timer Controls (44px touch targets) */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 pr-2">
            <Timer className="h-4 w-4 text-athloniq-lime" aria-hidden="true" />
            <span
              className={`font-mono text-xl font-bold tabular-nums ${
                restTimer > 0 ? "text-athloniq-lime" : "text-slate-500"
              }`}
            >
              {restFormatted}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onAdjustRestTimer(-15)}
            className="min-h-[44px] px-2.5 rounded-lg text-xs font-mono font-semibold bg-athloniq-surface text-slate-300 border border-athloniq-border hover:text-white"
            title="Decrease 15 seconds"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => onAdjustRestTimer(15)}
            className="min-h-[44px] px-2.5 rounded-lg text-xs font-mono font-semibold bg-athloniq-surface text-slate-300 border border-athloniq-border hover:text-white"
            title="Add 15 seconds"
          >
            +15s
          </button>

          {([60, 90, 120] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                onSelectRestPreset(sec);
                onStartRestTimer(sec);
              }}
              className={`min-h-[44px] px-2.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                restPreset === sec
                  ? "bg-athloniq-lime/15 text-athloniq-lime border border-athloniq-lime/40"
                  : "bg-athloniq-surface text-slate-400 border border-athloniq-border hover:text-white"
              }`}
            >
              {sec}s
            </button>
          ))}

          <button
            type="button"
            onClick={onToggleRestRunning}
            aria-label={restRunning ? "Pause rest timer" : "Start rest timer"}
            className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border transition-colors ${
              restRunning
                ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                : "bg-athloniq-lime/15 border-athloniq-lime/40 text-athloniq-lime"
            }`}
            title={restRunning ? "Pause timer" : "Start timer"}
          >
            {restRunning ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onResetRestTimer}
            aria-label="Reset rest timer"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-athloniq-surface border border-athloniq-border text-slate-400 hover:text-white"
            title="Reset timer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Hairline Exercise Set Ledger */}
      <div className="divide-y divide-athloniq-border border-y border-athloniq-border">
        {sessionExercises.map((ex, exIndex) => {
          const suggestion = getProgressionSuggestion(ex);
          const lastCompletedSet = [...ex.sets]
            .reverse()
            .find((s) => s.isCompleted);
          const lastLoad = lastCompletedSet?.loadKg ?? 0;
          const eqCfg = getEquipmentConfig(ex);

          return (
            <section key={ex.id} className="py-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-white">{ex.exerciseName}</h3>
                  <div className="text-xs text-slate-400 font-mono mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span className="tabular-nums">
                      Target: {ex.targetSets}×{ex.targetRepsMin}–{ex.targetRepsMax} · Rest:{" "}
                      {ex.restSeconds}s
                    </span>
                    {ex.equipmentKey && (
                      <span className="text-slate-500">
                        · Equipment: {eqCfg.item?.itemName ?? ex.equipmentKey} (
                        {eqCfg.maxLoadKg != null ? (
                          <span className="tabular-nums">{eqCfg.maxLoadKg} kg cap</span>
                        ) : (
                          "Load not set"
                        )}
                        )
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onMoveExercise && sessionExercises.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onMoveExercise(exIndex, -1)}
                        disabled={exIndex === 0}
                        aria-label={`Move ${ex.exerciseName} up`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-athloniq-border text-slate-400 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveExercise(exIndex, 1)}
                        disabled={exIndex === sessionExercises.length - 1}
                        aria-label={`Move ${ex.exerciseName} down`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-athloniq-border text-slate-400 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartRestTimer(ex.restSeconds)}
                    aria-label={`Start rest timer for ${ex.exerciseName}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-athloniq-border text-slate-400 hover:text-athloniq-lime"
                    title="Start exercise rest timer"
                  >
                    <Timer className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Progression Suggestion */}
              <WorkoutProgressionSuggestion
                suggestion={suggestion}
                lastSetLoadKg={lastLoad}
              />

              {/* Set Ledger Table Rows */}
              <div className="overflow-x-auto">
                <div className="min-w-[540px] divide-y divide-white/[0.06]">
                  <div className="grid grid-cols-[32px_minmax(150px,1fr)_72px_72px_72px_44px_32px_44px] gap-2 py-1.5 text-xs font-medium text-slate-400">
                    <div>Set</div>
                    <div>Load (kg)</div>
                    <div>Reps</div>
                    <div>RPE</div>
                    <div>RIR</div>
                    <div className="text-center">Done</div>
                    <div className="text-center">PR</div>
                    <div></div>
                  </div>

                  {ex.sets.map((set, idx) => (
                    <div
                      key={set.id}
                      className="grid grid-cols-[32px_minmax(150px,1fr)_72px_72px_72px_44px_32px_44px] gap-2 py-2 items-center"
                    >
                      <div className="text-xs font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {set.isBodyweight ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSet(ex.id, idx, { isBodyweight: false })
                            }
                            aria-label="Bodyweight set toggle"
                            title="Switch to weighted load"
                            className="min-h-[44px] px-3 rounded-lg text-xs text-slate-200 hover:text-athloniq-lime font-mono bg-athloniq-surface border border-athloniq-border"
                          >
                            BW
                          </button>
                        ) : (
                          <LoadStepper
                            value={set.loadKg}
                            incrementKg={eqCfg.minIncrementKg}
                            maxKg={eqCfg.maxLoadKg}
                            onChange={(nextLoadKg) =>
                              onUpdateSet(ex.id, idx, { loadKg: nextLoadKg })
                            }
                          />
                        )}
                      </div>

                      <div>
                        <input
                          type="number"
                          min="0"
                          aria-label="Reps"
                          value={set.reps === 0 ? "" : set.reps}
                          placeholder="0"
                          onChange={(e) => {
                            const val = e.target.value;
                            onUpdateSet(ex.id, idx, {
                              reps: val === "" ? 0 : parseInt(val, 10) || 0,
                            });
                          }}
                          className="w-full min-h-[44px] bg-athloniq-surface border border-athloniq-border rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-athloniq-lime focus:outline-none tabular-nums"
                        />
                      </div>

                      <div>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          step="0.5"
                          aria-label="RPE"
                          value={set.rpe ?? ""}
                          placeholder="–"
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "") {
                              onUpdateSet(ex.id, idx, { rpe: null });
                            } else {
                              const n = parseFloat(val);
                              onUpdateSet(ex.id, idx, {
                                rpe: isNaN(n) ? null : Math.min(10, Math.max(1, n)),
                              });
                            }
                          }}
                          className="w-full min-h-[44px] bg-athloniq-surface border border-athloniq-border rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-athloniq-lime focus:outline-none tabular-nums"
                        />
                      </div>

                      <div>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          step="1"
                          aria-label="RIR"
                          value={set.rir ?? ""}
                          placeholder="–"
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "") {
                              onUpdateSet(ex.id, idx, { rir: null });
                            } else {
                              const n = parseInt(val, 10);
                              onUpdateSet(ex.id, idx, {
                                rir: isNaN(n) ? null : Math.min(10, Math.max(0, n)),
                              });
                            }
                          }}
                          className="w-full min-h-[44px] bg-athloniq-surface border border-athloniq-border rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-athloniq-lime focus:outline-none tabular-nums"
                        />
                      </div>

                      <div className="flex justify-center">
                        <ClickSpark className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center">
                          <label
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center cursor-pointer"
                            title="Complete set"
                          >
                            <input
                              type="checkbox"
                              aria-label="Set completed"
                              checked={set.isCompleted}
                              onChange={(e) =>
                                onUpdateSet(ex.id, idx, { isCompleted: e.target.checked })
                              }
                              className="w-4 h-4 accent-athloniq-lime cursor-pointer"
                            />
                          </label>
                        </ClickSpark>
                      </div>

                      <div className="flex justify-center">
                        {set.isPr && <Star className="h-3.5 w-3.5 text-amber-400" />}
                      </div>

                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => onRemoveSet(ex.id, idx)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 hover:text-rose-400 transition-colors"
                          title="Delete set"
                          aria-label={`Delete set ${idx + 1} for ${ex.exerciseName}`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAddSet(ex.id)}
                className="w-full min-h-[44px] py-1.5 rounded-xl border border-dashed border-athloniq-border text-xs text-slate-400 hover:text-athloniq-lime hover:border-athloniq-lime/40 transition-colors font-mono inline-flex items-center justify-center"
              >
                + Add Set
              </button>
            </section>
          );
        })}
      </div>

      {/* Session Notes & Finish Trigger */}
      <div className="space-y-3 pt-1">
        <h3 className="text-sm font-semibold text-white">Session Notes</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="session-rpe-input" className="text-xs text-slate-400 block">
              Session RPE (1–10)
            </label>
            <input
              id="session-rpe-input"
              type="number"
              min="1"
              max="10"
              step="0.5"
              value={sessionRpe ?? ""}
              placeholder="–"
              onChange={(e) => {
                const val = e.target.value;
                if (val === "") {
                  onSessionRpeChange(null);
                } else {
                  const n = parseFloat(val);
                  onSessionRpeChange(isNaN(n) ? null : Math.min(10, Math.max(1, n)));
                }
              }}
              className="w-full min-h-[44px] mt-1 bg-athloniq-surface border border-athloniq-border rounded-xl px-3 py-2 text-sm text-white font-mono focus:border-athloniq-lime focus:outline-none tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="session-notes-input" className="text-xs text-slate-400 block">
              Notes
            </label>
            <textarea
              id="session-notes-input"
              value={sessionNotes}
              onChange={(e) => onSessionNotesChange(e.target.value)}
              placeholder="Session notes..."
              rows={2}
              className="w-full mt-1 bg-athloniq-surface border border-athloniq-border rounded-xl px-3 py-2 text-sm text-white focus:border-athloniq-lime focus:outline-none resize-none"
            />
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          className="w-full min-h-[44px]"
          onClick={onFinishSession}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Finish &amp; Save Session</span>
        </Button>
      </div>
    </div>
  );
};
