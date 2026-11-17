import type { ReactNode } from "react";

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
  return (
    <header className="shrink-0 px-6 pt-6 pb-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight">{title}</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">{description}</p>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>

      <dl
        className="mt-5 grid max-w-xl overflow-hidden rounded-lg border border-line bg-surface"
        style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
      >
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`px-4 py-2.5 ${index > 0 ? "border-l border-line" : ""}`}
          >
            <dt className="text-[11px] leading-none text-dim">{stat.label}</dt>
            <dd
              className={`mt-1.5 truncate text-[19px] font-semibold leading-none tabular-nums ${
                stat.accent ? "text-brass" : ""
              }`}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
