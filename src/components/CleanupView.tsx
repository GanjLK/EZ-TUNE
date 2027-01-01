import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CircleCheck,
  CircleX,
  Eraser,
  RefreshCw,
  Search,
  SearchX,
} from "lucide-react";
import type { CleanupItem, CleanupResult } from "../api";
import { formatBytes, normalize, plural } from "../lib/format";
import { EASE, useReducedMotion } from "../lib/motion";
import { ListSkeleton } from "./Skeletons";
import { SelectionPresetBar } from "./SelectionPresetBar";
import { EmptyState, ErrorBanner } from "./States";
import { Badge, Button, Checkbox } from "./ui";

interface CleanupViewProps {
  items: CleanupItem[] | null;
  selected: Set<string>;
  results: Record<string, CleanupResult>;
  error: string | null;
  locked: boolean;
  onToggle: (id: string, checked: boolean) => void;
  onBulk: (ids: string[], checked: boolean) => void;
  onReload: () => void;
}

export function CleanupView({
  items,
  selected,
  results,
  error,
  locked,
  onToggle,
  onBulk,
  onReload,
}: CleanupViewProps) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    const list = items ?? [];
    if (!needle) return list;
    return list.filter((item) =>
      normalize(`${item.title} ${item.description} ${item.path}`).includes(needle),
    );
  }, [items, query]);

  const suggestedIds = visible
    .filter((item) => item.suggested && item.sizeBytes > 0)
    .map((item) => item.id);
  const nonEmptyIds = visible.filter((item) => item.sizeBytes > 0).map((item) => item.id);
  const visibleIds = visible.map((item) => item.id);
  const selectedVisibleCount = nonEmptyIds.filter((id) => selected.has(id)).length;
  const isNoneActive = selectedVisibleCount === 0;
  const isAllActive = nonEmptyIds.length > 0 && selectedVisibleCount === nonEmptyIds.length;
  const isSuggestedActive =
    suggestedIds.length > 0 &&
    selectedVisibleCount === suggestedIds.length &&
    suggestedIds.every((id) => selected.has(id));
  const filtering = query.trim() !== "";

  function selectOnlySuggested() {
    const keep = new Set(suggestedIds);
    const toUncheck = visibleIds.filter((id) => !keep.has(id));
    if (toUncheck.length > 0) onBulk(toUncheck, false);
    if (suggestedIds.length > 0) onBulk(suggestedIds, true);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-6 py-3">
        <div className="relative w-52">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <label htmlFor="cleanup-search" className="sr-only">
            Buscar elementos de limpieza
          </label>
          <input
            id="cleanup-search"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={locked}
            placeholder="Buscar"
            className="h-8 w-full rounded-[6px] border border-line-strong bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-dim transition-colors focus:border-accent/60 disabled:opacity-40"
          />
        </div>

        <SelectionPresetBar
          layoutKey="cleanup"
          suggestedLabel="Solo sugeridos"
          suggestedCount={suggestedIds.length}
          allCount={nonEmptyIds.length}
          selectedCount={selectedVisibleCount}
          isSuggestedActive={isSuggestedActive}
          isAllActive={isAllActive}
          isNoneActive={isNoneActive}
          disabled={locked}
          onSelectSuggested={selectOnlySuggested}
          onSelectAll={() => onBulk(nonEmptyIds, true)}
          onSelectNone={() => onBulk(visibleIds, false)}
        />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-1.5 border-b border-line px-6 py-2 text-[11px] leading-snug text-muted">
        <span className="flex items-center gap-2">
          <Badge tone="safe">Seguro</Badge>
          Temporales y registros que Windows regenera si hacen falta.
        </span>
        <span className="flex items-center gap-2">
          <Badge tone="risk">Revisar</Badge>
          Borrado definitivo (Papelera, Windows.old o perfiles huérfanos de navegadores).
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-6 pb-28 pt-2">
          {error && (
            <div className="mt-2">
              <ErrorBanner
                message={error}
                onRetry={locked ? undefined : onReload}
                retryLabel="Volver a escanear"
              />
            </div>
          )}

          {items === null ? (
            !error && <ListSkeleton rows={6} label="Calculando espacio recuperable" />
          ) : visible.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={<SearchX className="size-4" />}
                title="Ningún elemento coincide"
                description="Prueba con otra palabra o borra la búsqueda."
                action={
                  <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                    Limpiar búsqueda
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<Eraser className="size-4" />}
                title="Todo limpio"
                description="No se encontraron ubicaciones con archivos temporales por limpiar."
                action={
                  <Button variant="outline" size="sm" onClick={onReload} disabled={locked}>
                    <RefreshCw className="size-3.5" />
                    Volver a escanear
                  </Button>
                }
              />
            )
          ) : (
            <ul aria-label="Elementos de limpieza">
              {visible.map((item, index) => (
                <CleanupRow
                  key={item.id}
                  item={item}
                  index={index}
                  checked={selected.has(item.id)}
                  result={results[item.id]}
                  locked={locked}
                  onToggle={onToggle}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function CleanupRow({
  item,
  index,
  checked,
  result,
  locked,
  onToggle,
}: {
  item: CleanupItem;
  index: number;
  checked: boolean;
  result?: CleanupResult;
  locked: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const delay = reduce || index >= 10 ? 0 : index * 0.018;
  const empty = item.sizeBytes === 0;
  const id = `clean-${item.id}`;

  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE, delay } }}
      className={`flex items-start gap-3 border-b border-line/70 py-2.5 pr-2 transition-colors ${
        empty ? "" : "hover:bg-surface/50"
      } ${checked ? "bg-accent/[0.06]" : ""}`}
    >
      <div className="grid size-7 shrink-0 place-items-center">
        <Checkbox
          id={id}
          checked={checked}
          disabled={locked || empty}
          onCheckedChange={(value) => onToggle(item.id, value)}
          label={`Seleccionar ${item.title}`}
        />
      </div>

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label
            htmlFor={locked || empty ? undefined : id}
            className={`max-w-full text-[13px] font-medium leading-snug ${
              empty ? "text-dim" : locked ? "text-ink" : "cursor-pointer text-ink"
            }`}
          >
            {item.title}
          </label>
          <Badge tone={item.caution ? "risk" : "safe"}>
            {item.caution ? "Revisar" : "Seguro"}
          </Badge>
          {item.suggested && !empty && <Badge tone="accent">Sugerido</Badge>}
          <span className="ml-auto font-mono text-xs font-medium text-ink tabular-nums">
            {empty ? "Vacío" : formatBytes(item.sizeBytes)}
          </span>
        </div>

        <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.description}</p>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] leading-4 text-dim">
          <span className="max-w-full break-all font-mono">{item.path}</span>
          {!empty && (
            <span className="tabular-nums">· {plural(item.fileCount, "archivo", "archivos")}</span>
          )}
        </div>

        {result && (
          <div
            className={`mt-1 flex items-start gap-1.5 text-[11px] leading-snug ${
              result.ok ? "text-safe" : "text-danger"
            }`}
            title={result.message}
          >
            {result.ok ? (
              <CircleCheck className="mt-px size-3 shrink-0" />
            ) : (
              <CircleX className="mt-px size-3 shrink-0" />
            )}
            <span className="truncate">
              {result.freedBytes > 0
                ? `${formatBytes(result.freedBytes)} liberados · ${result.message}`
                : result.message}
            </span>
          </div>
        )}
      </div>
    </motion.li>
  );
}
