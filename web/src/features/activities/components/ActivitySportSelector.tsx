import React from "react";
import { ActivityType } from "@/types";
import { RubberSegment } from "@/components/ui/RubberSegment";
import { ACTIVITY_MODES } from "../constants";

interface ActivitySportSelectorProps {
  activeMode: ActivityType;
  onSelectMode: (mode: ActivityType) => void;
}

export const ActivitySportSelector: React.FC<ActivitySportSelectorProps> = ({
  activeMode,
  onSelectMode,
}) => {
  return (
    <RubberSegment
      options={ACTIVITY_MODES.map((mode) => ({ id: mode, label: mode }))}
      value={activeMode}
      onChange={onSelectMode}
      ariaLabel="Activity Sport Mode"
    />
  );
};
