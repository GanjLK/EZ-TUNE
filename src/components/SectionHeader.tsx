import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE } from "../lib/motion";

export interface Stat {
  label: string;
  value: string | number;
  accent?: boolean;
}

interface SectionHeaderProps {
  title: string;
  description: string;
  stats: Stat[];
  actions?: ReactNode;
}

export function SectionHeader({ title, description, stats, actions }: SectionHeaderProps) {
  const reduce = useReducedMotion();

  return (
    <header className="shrink-0 px-6 pt-6 pb-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-[family-name:var(--font-display)] text-[23px] font-bold leading-tight tracking-[-0.025em]">
            {title}
          </h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">{description}</p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>

      <dl
        className="mt-5 grid max-w-xl overflow-hidden rounded-[8px] border border-line bg-surface"
        style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
      >
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`relative px-4 py-2.5 ${index > 0 ? "border-l border-line" : ""}`}
          >
            <AnimatePresence initial={false}>
              {stat.accent && (
                <motion.span
                  key="accent-line"
                  aria-hidden="true"
                  initial={{ scaleX: reduce ? 1 : 0, opacity: 0 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  exit={{ scaleX: reduce ? 1 : 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0.1 : 0.18, ease: EASE }}
                  className="absolute inset-x-0 top-0 h-[2px] origin-left bg-accent"
                />
              )}
            </AnimatePresence>
            <dt className="text-[11px] leading-none text-dim">{stat.label}</dt>
            <dd
              className={`mt-1.5 truncate text-[19px] font-semibold leading-none tabular-nums ${
                stat.accent ? "text-accent-text" : ""
              }`}
            >
              <CountFlip value={stat.value} reduce={Boolean(reduce)} />
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

function CountFlip({ value, reduce }: { value: string | number; reduce: boolean }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={String(value)}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: -5 }}
        transition={{ duration: 0.14, ease: EASE }}
        className="inline-block"
      >
        {value}
      </motion.span>
    </AnimatePresence>
  );
}
