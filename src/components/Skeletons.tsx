export function ListSkeleton({ rows = 6, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="animate-pulse space-y-0 motion-reduce:animate-none">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-start gap-3 border-b border-line/70 py-3.5">
          <div className="mt-0.5 size-4 shrink-0 rounded-[4px] bg-line" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="h-3 rounded-sm bg-line" style={{ width: `${34 + ((index * 13) % 32)}%` }} />
              <div className="h-3 w-10 rounded-sm bg-line/70" />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-2.5 w-16 rounded-sm bg-line/60" />
              <div className="h-2.5 w-2 rounded-sm bg-line/40" />
              <div className="h-2.5 w-20 rounded-sm bg-line/60" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div role="status" aria-label="Leyendo los respaldos" className="grid animate-pulse gap-3 motion-reduce:animate-none sm:grid-cols-2">
      <span className="sr-only">Leyendo los respaldos</span>
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className="rounded-lg border border-line bg-surface p-4">
          <div className="h-3.5 w-32 rounded-sm bg-line" />
          <div className="mt-2.5 h-2.5 w-24 rounded-sm bg-line/60" />
          <div className="mt-5 flex items-center justify-between">
            <div className="h-2.5 w-36 rounded-sm bg-line/50" />
            <div className="h-8 w-20 rounded-md bg-line/70" />
          </div>
        </div>
      ))}
    </div>
  );
}
