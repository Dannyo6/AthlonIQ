import React from "react";
import { Minus, Plus } from "lucide-react";

export interface LoadStepperProps {
  value: number;
  incrementKg: number | null;
  maxKg?: number | null;
  onChange: (nextLoadKg: number) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

function roundWeight(val: number): number {
  return Math.round(val * 100) / 100;
}

export const LoadStepper: React.FC<LoadStepperProps> = ({
  value,
  incrementKg,
  maxKg = null,
  onChange,
  ariaLabel = "Load (kg)",
  disabled = false,
}) => {
  const canStep =
    !disabled && incrementKg !== null && Number.isFinite(incrementKg) && incrementKg > 0;
  const stepValue = canStep ? incrementKg! : 0.5;

  const handleDecrement = () => {
    if (!canStep) return;
    const next = Math.max(0, roundWeight(value - incrementKg!));
    onChange(next);
  };

  const handleIncrement = () => {
    if (!canStep) return;
    const rawNext = roundWeight(value + incrementKg!);
    const next = maxKg != null && Number.isFinite(maxKg) ? Math.min(maxKg, rawNext) : rawNext;
    onChange(next);
  };

  return (
    <div className="inline-flex items-center rounded-lg border border-athloniq-border bg-athloniq-surface overflow-hidden">
      <button
        type="button"
        onClick={handleDecrement}
        disabled={!canStep || value <= 0}
        aria-label={
          canStep
            ? `Decrease load by ${incrementKg} kg`
            : "Decrease load (set increment in Profile)"
        }
        title={
          canStep
            ? `-${incrementKg} kg`
            : "Set load increment in Profile to enable steppers"
        }
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-r border-athloniq-border"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <input
        type="number"
        step={stepValue}
        min="0"
        max={maxKg ?? undefined}
        disabled={disabled}
        aria-label={ariaLabel}
        value={value === 0 ? "" : value}
        placeholder="0"
        onChange={(e) => {
          const val = e.target.value;
          onChange(val === "" ? 0 : Math.max(0, parseFloat(val) || 0));
        }}
        className="w-14 sm:w-16 min-h-[44px] bg-transparent px-1.5 text-center text-xs text-white font-mono focus:outline-none focus:bg-athloniq-card tabular-nums"
      />

      <button
        type="button"
        onClick={handleIncrement}
        disabled={!canStep || (maxKg != null && value >= maxKg)}
        aria-label={
          canStep
            ? `Increase load by ${incrementKg} kg`
            : "Increase load (set increment in Profile)"
        }
        title={
          canStep
            ? `+${incrementKg} kg`
            : "Set load increment in Profile to enable steppers"
        }
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-300 hover:text-athloniq-lime hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors border-l border-athloniq-border"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
