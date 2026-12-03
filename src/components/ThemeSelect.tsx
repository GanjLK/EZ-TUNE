import { motion } from "framer-motion";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ComponentType } from "react";
import { EASE } from "../lib/motion";
import type { ThemePref } from "../lib/theme";

const OPTIONS: {
  value: ThemePref;
  label: string;
  title: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { value: "light", label: "Tema claro", title: "Claro", icon: Sun },
  { value: "dark", label: "Tema oscuro", title: "Oscuro", icon: Moon },
  { value: "system", label: "Tema del sistema", title: "Sistema", icon: Monitor },
];

export function ThemeSelect({
  pref,
  onChange,
}: {
  pref: ThemePref;
  onChange: (pref: ThemePref) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span id="theme-label" className="pl-1 text-[11px] text-dim">
        Tema
      </span>
      <div
        role="group"
        aria-labelledby="theme-label"
        className="flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
      >
        {OPTIONS.map(({ value, label, title, icon: Icon }) => {
          const active = pref === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              aria-label={label}
              title={title}
              onClick={() => onChange(value)}
              className={`relative grid size-7 place-items-center rounded-[4px] transition-colors duration-150 ${
                active ? "text-accent-text" : "text-dim hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="theme-active"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[4px] bg-accent/14"
                  transition={{ duration: 0.2, ease: EASE }}
                />
              )}
              <Icon className="relative z-10 size-3.5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
