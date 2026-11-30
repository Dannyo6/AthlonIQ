export interface RubberSegmentOption<T extends string = string> {
  id: T;
  label: string;
}

export interface RubberSegmentProps<T extends string = string> {
  options: readonly RubberSegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function RubberSegment<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
}: RubberSegmentProps<T>) {
  if (options.length > 4) {
    throw new Error("RubberSegment supports at most 4 options.");
  }

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-primitive="rubber-segment"
      className="relative grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-athloniq-well border border-athloniq-border"
    >
      {/* Smooth sliding highlight track on sm+ single-row layout */}
      <span
        aria-hidden="true"
        className="hidden sm:block absolute top-1 bottom-1 left-1 rounded-lg bg-athloniq-lime transition-transform duration-200 pointer-events-none"
        style={{
          width: `calc((100% - 0.5rem) / ${Math.max(1, options.length)})`,
          transform: `translateX(${activeIdx * 100}%)`,
        }}
      />

      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer select-none ${
              isActive
                ? "bg-athloniq-lime sm:bg-transparent text-athloniq-dark font-bold"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
