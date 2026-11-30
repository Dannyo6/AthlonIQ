import React, { useEffect } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SessionExercise } from "../constants";

export interface WorkoutFinishSheetProps {
  isOpen: boolean;
  sessionTitle: string;
  sessionExercises: SessionExercise[];
  sessionStartTime: Date | null;
  sessionRpe: number | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const WorkoutFinishSheet: React.FC<WorkoutFinishSheetProps> = ({
  isOpen,
  sessionTitle,
  sessionExercises,
  sessionStartTime,
  sessionRpe,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const allSets = sessionExercises.flatMap((ex) => ex.sets);
  const completedSets = allSets.filter((s) => s.isCompleted);
  const totalVolumeKg = completedSets
    .filter((s) => !s.isBodyweight)
    .reduce((sum, s) => sum + s.reps * s.loadKg, 0);
  const elapsedMin = sessionStartTime
    ? Math.max(0, Math.round((Date.now() - sessionStartTime.getTime()) / 60000))
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div
        className="fixed inset-0 bg-athloniq-dark/80 backdrop-blur-sm"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="finish-workout-title"
        className="relative z-10 w-full md:max-w-md rounded-t-2xl md:rounded-2xl bg-athloniq-card border-t md:border border-athloniq-border p-5 space-y-4 shadow-2xl motion-enter"
      >
        <div className="flex items-center justify-between border-b border-athloniq-border pb-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Session summary</p>
            <h3
              id="finish-workout-title"
              className="font-display text-2xl font-bold text-white tracking-[0.015em]"
            >
              Finish Workout Session
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close finish confirmation"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="text-sm font-semibold text-white">
            {sessionTitle || "Strength Session"}
          </div>

          <div className="grid grid-cols-2 gap-3 border-y border-white/[0.08] py-3 text-xs">
            <div>
              <span className="text-slate-400 block">Completed sets</span>
              <span className="text-base font-mono font-bold text-white tabular-nums">
                {completedSets.length} / {allSets.length}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Total volume</span>
              <span className="text-base font-mono font-bold text-athloniq-lime tabular-nums">
                {Math.round(totalVolumeKg).toLocaleString()} kg
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Exercises</span>
              <span className="text-sm font-mono font-semibold text-slate-200 tabular-nums">
                {sessionExercises.length}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Duration / RPE</span>
              <span className="text-sm font-mono font-semibold text-slate-200 tabular-nums">
                {elapsedMin != null ? `${elapsedMin} min` : "—"} ·{" "}
                {sessionRpe != null ? `RPE ${sessionRpe}` : "RPE —"}
              </span>
            </div>
          </div>

          {completedSets.length === 0 && (
            <p className="text-xs text-amber-300">
              No sets are marked completed yet. You can still save or return to check them off.
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px]"
            onClick={onCancel}
          >
            Back to Session
          </Button>
          <Button
            type="button"
            variant="primary"
            className="min-h-[44px] gap-1.5"
            onClick={onConfirm}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Confirm &amp; Save</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
