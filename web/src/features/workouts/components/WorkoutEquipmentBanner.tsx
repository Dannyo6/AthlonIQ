import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Badge, ProvenanceBadge } from "@/components/ui/Badge";

export interface WorkoutEquipmentBannerProps {
  isEquipmentLocked: boolean;
  lockReason?: "unconfirmed" | "missing_increment" | null;
}

export const WorkoutEquipmentBanner: React.FC<WorkoutEquipmentBannerProps> = ({
  isEquipmentLocked,
  lockReason,
}) => {
  if (!isEquipmentLocked) return null;

  const effectiveReason = lockReason ?? "unconfirmed";
  const isUnconfirmed = effectiveReason === "unconfirmed";

  return (
    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <div className="text-sm font-bold text-white">
            {isUnconfirmed
              ? "Equipment confirmation required for load progressions"
              : "Load increment not set for weight suggestions"}
          </div>
          <p className="text-xs text-amber-300/90 mt-0.5">
            {isUnconfirmed
              ? "Sets can still be logged manually, but automated load/increment recommendations remain locked until home-gym equipment limits are confirmed."
              : "Equipment is confirmed, but free-weight max load or minimum increment is missing. Sets can still be logged manually; configure limits to unlock weight suggestions."}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {isUnconfirmed ? (
          <ProvenanceBadge provenance="unconfirmed_equipment" />
        ) : (
          <Badge variant="amber">INCREMENT NOT SET</Badge>
        )}
        <Link
          to="/profile?step=equipment"
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-athloniq-lime hover:bg-athloniq-lime-hover shadow-glow-lime transition-colors active:scale-[0.98] shrink-0"
        >
          {isUnconfirmed ? "Confirm Equipment in Profile →" : "Set Load Increment in Profile →"}
        </Link>
      </div>
    </div>
  );
};
