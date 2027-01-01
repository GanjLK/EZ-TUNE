import { motion } from "framer-motion";
import { CheckCheck, Sparkles, X } from "lucide-react";

type PresetId = "suggested" | "all" | "none";

interface SelectionPresetBarProps {
  layoutKey: string;
  suggestedLabel: string;
  suggestedCount: number;
  allCount: number;
  selectedCount: number;
  isSuggestedActive: boolean;
  isAllActive: boolean;
  isNoneActive: boolean;
  disabled?: boolean;
  onSelectSuggested: () => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
}

export function SelectionPresetBar({
  layoutKey,
  suggestedLabel,
  suggestedCount,
  allCount,
  selectedCount,
  isSuggestedActive,
  isAllActive,
  isNoneActive,
  disabled = false,
  onSelectSuggested,
  onSelectAll,
  onSelectNone,
}: SelectionPresetBarProps) {
  const activePreset: PresetId | null = isNoneActive
    ? "none"
    : isSuggestedActive
      ? "suggested"
      : isAllActive
        ? "all"
        : null;

  const custom = activePreset === null && selectedCount > 0;

  const options: {
    id: PresetId;
    label: string;
    count?: number;
    disabled: boolean;
    onClick: () => void;
    accent: boolean;
  }[] = [
    {
      id: "suggested",
      label: suggestedLabel,
      count: suggestedCount,
      disabled: disabled || suggestedCount === 0,
      onClick: onSelectSuggested,
      accent: true,
    },
    {
      id: "all",
      label: "Todo",
      count: allCount,
      disabled: disabled || allCount === 0,
      onClick: onSelectAll,
      accent: true,
    },
    {
      id: "none",
      label: "Nada",
      disabled: disabled || isNoneActive,
      onClick: onSelectNone,
      accent: false,
    },
  ];

  return (
    <div className="ml-auto flex items-center gap-2">
      {custom && (
        <span className="rounded-[5px] border border-line bg-surface px-2 py-1 text-[11px] font-medium text-muted tabular-nums">
          Manual ({selectedCount})
        </span>
      )}

      <div
        role="group"
        aria-label="Selección rápida"
        className="flex items-center gap-0.5 rounded-[7px] border border-line bg-surface p-0.5"
      >
        {options.map((option) => {
          const active = activePreset === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              disabled={option.disabled}
              onClick={option.onClick}
              className={`relative inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-[12px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                active
                  ? option.accent
                    ? "font-medium text-accent-text"
                    : "font-medium text-ink"
                  : "text-muted hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`selection-preset-${layoutKey}`}
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-[5px] border ${
                    option.accent
                      ? "border-accent/35 bg-accent/15"
                      : "border-line-strong bg-raised"
                  }`}
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {option.id === "suggested" ? (
                  <Sparkles className="size-3 shrink-0" />
                ) : option.id === "all" ? (
                  <CheckCheck className="size-3 shrink-0" />
                ) : (
                  <X className="size-3 shrink-0" />
                )}
                <span>{option.label}</span>
                {typeof option.count === "number" && option.count > 0 && (
                  <span
                    className={`rounded-[4px] px-1 font-mono text-[10.5px] leading-4 tabular-nums ${
                      active && option.accent
                        ? "bg-accent/20 text-accent-text"
                        : "bg-line/70 text-dim"
                    }`}
                  >
                    {option.count}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
