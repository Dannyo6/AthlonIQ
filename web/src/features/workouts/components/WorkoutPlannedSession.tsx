import React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { WorkoutSession, WorkoutTemplate, Weekday } from "@/types";
import { Play } from "lucide-react";

export interface WorkoutPlannedSessionProps {
  todaySessions: WorkoutSession[];
  readiness?: { status: string; readinessScore?: number } | null;
  plannedTemplate: WorkoutTemplate | null;
  todayWeekday: Weekday;
  onStartTemplate: (template: WorkoutTemplate) => void;
}

export const WorkoutPlannedSession: React.FC<WorkoutPlannedSessionProps> = ({
  todaySessions,
  readiness,
  plannedTemplate,
  todayWeekday,
  onStartTemplate,
}) => {
  const hasCompletedToday = todaySessions.some((s) => s.completed);

  if (hasCompletedToday) {
    const completedSession = todaySessions.find((s) => s.completed);
    return (
      <section
        data-surface="flat"
        className="border-y border-white/[0.08] py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-emerald-400">
              Session completed today
            </span>
            <Badge variant="emerald">Finished</Badge>
          </div>
          <h3 className="text-base font-bold text-white">
            {completedSession?.title ?? "Workout Session"}
          </h3>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {completedSession?.durationMinutes
              ? `${completedSession.durationMinutes} min · `
              : ""}
            {completedSession?.sets.filter((s) => s.isCompleted).length ?? 0}{" "}
            sets logged
          </p>
        </div>

        {plannedTemplate && (
          <Button
            variant="outline"
            className="min-h-[44px] shrink-0"
            onClick={() => onStartTemplate(plannedTemplate)}
          >
            <Play className="h-4 w-4" aria-hidden="true" /> Start Another Session
          </Button>
        )}
      </section>
    );
  }

  if (!plannedTemplate) {
    return (
      <section
        data-surface="flat"
        className="border-y border-white/[0.08] py-4 space-y-1"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-slate-400">
            Today&apos;s planned session
          </span>
          <Badge variant="neutral">{todayWeekday}</Badge>
          {readiness && (
            <Badge variant={readiness.status === "Prime" ? "lime" : "neutral"}>
              {readiness.status}
              {readiness.readinessScore != null ? (
                <span className="font-mono tabular-nums ml-1">
                  ({readiness.readinessScore})
                </span>
              ) : null}
            </Badge>
          )}
        </div>
        <h3 className="text-base font-bold text-white">
          No session planned — pick a template
        </h3>
        <p className="text-xs text-slate-400">
          Assign a template below to {todayWeekday} to schedule it automatically for this day of the week.
        </p>
      </section>
    );
  }

  return (
    <section
      data-surface="raised"
      className="rounded-xl bg-athloniq-card border border-athloniq-lime/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-athloniq-lime">
            Today&apos;s planned session
          </span>
          <Badge variant="lime">{todayWeekday}</Badge>
          {readiness && (
            <Badge variant={readiness.status === "Prime" ? "lime" : "neutral"}>
              {readiness.status}
              {readiness.readinessScore != null ? (
                <span className="font-mono tabular-nums ml-1">
                  ({readiness.readinessScore})
                </span>
              ) : null}
            </Badge>
          )}
        </div>
        <h3 className="text-base font-bold text-white">
          {plannedTemplate.name}
        </h3>
        <p className="text-xs text-slate-400">
          Focus: {plannedTemplate.focus} ·{" "}
          <span className="font-mono tabular-nums text-slate-300">
            {plannedTemplate.estimatedDurationMin != null
              ? `Est. ${plannedTemplate.estimatedDurationMin}m · `
              : ""}
            {plannedTemplate.exercises.length} exercises
          </span>
        </p>
      </div>

      <Button
        variant="primary"
        className="min-h-[44px] shrink-0"
        onClick={() => onStartTemplate(plannedTemplate)}
      >
        <Play className="h-4 w-4" aria-hidden="true" /> Start Today&apos;s Session
      </Button>
    </section>
  );
};
