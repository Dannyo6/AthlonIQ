import React from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { WorkoutSession } from "@/types";
import { Trash2 } from "lucide-react";

export interface WorkoutHistoryListProps {
  workoutSessions: WorkoutSession[];
  onDeleteSession: (id: string) => void;
  onBrowseTemplates?: () => void;
}

export const WorkoutHistoryList: React.FC<WorkoutHistoryListProps> = ({
  workoutSessions,
  onDeleteSession,
  onBrowseTemplates,
}) => {
  if (workoutSessions.length === 0) {
    return (
      <div className="border-y border-athloniq-border py-12 text-center text-slate-400 space-y-3">
        <p className="text-sm">No sessions logged yet. Start your first workout!</p>
        {onBrowseTemplates && (
          <Button
            variant="outline"
            className="min-h-[44px]"
            onClick={onBrowseTemplates}
          >
            Browse Templates
          </Button>
        )}
      </div>
    );
  }

  const sortedSessions = [...workoutSessions].sort((a, b) =>
    b.loggedDate.localeCompare(a.loggedDate)
  );

  return (
    <div className="divide-y divide-athloniq-border border-y border-athloniq-border">
      {sortedSessions.map((session) => {
        const totalVolume = session.sets
          .filter((s) => s.isCompleted && !s.isBodyweight)
          .reduce((sum, s) => sum + s.reps * s.loadKg, 0);
        const prs = session.sets.filter((s) => s.isPr).length;

        return (
          <div key={session.id} className="py-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-white text-base">{session.title}</h3>
                <div className="text-xs text-slate-400 font-mono mt-0.5 tabular-nums">
                  {session.loggedDate}
                  {session.durationMinutes && ` · ${session.durationMinutes} min`}
                  {session.sessionRpe && ` · RPE ${session.sessionRpe}`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {prs > 0 && (
                  <Badge variant="lime" className="font-mono tabular-nums">
                    {prs} PR{prs > 1 ? "s" : ""}
                  </Badge>
                )}
                <Badge variant={session.completed ? "emerald" : "amber"}>
                  {session.completed ? "COMPLETED" : "IN PROGRESS"}
                </Badge>
                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  title="Delete workout entry"
                  aria-label="Delete workout entry"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            {totalVolume > 0 && (
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                Total Volume:{" "}
                <span className="text-white font-semibold">{totalVolume.toLocaleString()} kg</span>
                {" · "}
                {session.sets.filter((s) => s.isCompleted).length} sets completed
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
