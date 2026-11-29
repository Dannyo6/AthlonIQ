import React from "react";
import { cn } from "@/lib/utils";
import type { DisplayBadge, Provenance } from "@/types";

export type ProvenanceType = Provenance | DisplayBadge;

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "lime" | "emerald" | "amber" | "rose" | "neutral";
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = "lime",
  children,
  ...props
}) => {
  const variantStyles = {
    lime: "bg-athloniq-lime/15 text-athloniq-lime border-athloniq-lime/30 badge-inset",
    emerald: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 badge-inset",
    amber: "bg-amber-500/15 text-amber-300 border-amber-500/30 badge-inset",
    rose: "bg-rose-500/15 text-rose-300 border-rose-500/30 badge-inset",
    neutral: "bg-athloniq-surface text-slate-300 border-white/[0.08] btn-sheen-subtle",
  }[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wider uppercase tabular-nums",
        variantStyles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};

interface ProvenanceBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  provenance: Provenance | DisplayBadge;
  labelOverride?: string;
}

export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({
  provenance,
  labelOverride,
  className,
  ...props
}) => {
  const config: Record<
    string,
    { label: string; style: string }
  > = {
    provisional_default: {
      label: "PROVISIONAL (1.6–2.2G/KG)",
      style: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    },
    calculated_estimate: {
      label: "CALCULATED ESTIMATE",
      style: "bg-athloniq-lime/15 text-athloniq-lime border-athloniq-lime/40 font-semibold",
    },
    user_confirmed: {
      label: "USER CONFIRMED",
      style: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    },
    awaiting_onboarding: {
      label: "AWAITING ONBOARDING",
      style: "bg-athloniq-surface text-slate-400 border-athloniq-border-alt",
    },
    unconfirmed_equipment: {
      label: "UNCONFIRMED EQUIPMENT",
      style: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    },
    ai_estimated: {
      label: "AI ESTIMATED",
      style: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    },
  };

  const current = config[provenance] || {
    label: provenance.replace(/_/g, " ").toUpperCase(),
    style: "bg-athloniq-surface text-slate-400 border-athloniq-border-alt",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border tracking-wider uppercase tabular-nums",
        current.style,
        className
      )}
      {...props}
    >
      {labelOverride || current.label}
    </span>
  );
};

interface ProvenanceDotProps {
  provenance: Provenance | DisplayBadge;
  compact?: boolean;
  className?: string;
}

const PROVENANCE_COPY: Record<string, { label: string; dotClass: string }> = {
  user_confirmed: { label: "Confirmed by you", dotClass: "bg-emerald-400" },
  manual_entry: { label: "Manual entry", dotClass: "bg-emerald-400" },
  user_corrected: { label: "Corrected by you", dotClass: "bg-emerald-400" },
  verified_reference: { label: "Verified reference", dotClass: "bg-emerald-400" },
  calculated_estimate: { label: "Calculated from your logs", dotClass: "bg-athloniq-lime" },
  provisional_default: { label: "Initial baseline estimate", dotClass: "bg-amber-400" },
  awaiting_onboarding: { label: "Setup incomplete", dotClass: "bg-white/40" },
  unconfirmed_equipment: { label: "Equipment unconfirmed", dotClass: "bg-amber-400" },
  ai_estimated: { label: "AI estimate (needs review)", dotClass: "bg-amber-400" },
};

export const ProvenanceDot: React.FC<ProvenanceDotProps> = ({
  provenance,
  compact = false,
  className,
}) => {
  const entry = PROVENANCE_COPY[provenance] || {
    label: provenance.replace(/_/g, " "),
    dotClass: "bg-white/40",
  };

  if (compact) {
    return (
      <span
        title={entry.label}
        aria-label={entry.label}
        className={cn(
          "inline-flex items-center justify-center h-5 w-5 rounded-full hover:bg-white/[0.06] shrink-0",
          className
        )}
      >
        <span className={cn("h-2 w-2 rounded-full shrink-0", entry.dotClass)} aria-hidden="true" />
        <span className="sr-only">{entry.label}</span>
      </span>
    );
  }

  return (
    <span
      title={entry.label}
      className={cn("inline-flex items-center gap-1.5 text-[11px] text-slate-400", className)}
    >
      <span className={cn("h-2 w-2 rounded-full shrink-0", entry.dotClass)} aria-hidden="true" />
      <span className="truncate">{entry.label}</span>
    </span>
  );
};
