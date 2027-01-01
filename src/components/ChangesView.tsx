import { useMemo, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  CircleCheck,
  CircleX,
  RefreshCw,
  Search,
  SearchX,
} from "lucide-react";
import type { Change, Group, ItemResult, Risk } from "../api";
import { normalize } from "../lib/format";
import { EASE, useReducedMotion } from "../lib/motion";
import { SECTION_META } from "../views";
import { ListSkeleton } from "./Skeletons";
import { SelectionPresetBar } from "./SelectionPresetBar";
import { EmptyState, ErrorBanner } from "./States";
import { Badge, Button, Checkbox, Tip } from "./ui";

type RiskFilter = "all" | Risk;

const RISK_OPTIONS: { value: RiskFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "safe", label: "Seguros" },
  { value: "aggressive", label: "Agresivos" },
];

const STATE_HELP: Record<string, string> = {
  automatico: "Automático: arranca con Windows.",
  manual: "Manual: arranca solo cuando se necesita.",
  deshabilitado: "Deshabilitado: no arranca nunca.",
};

function stateHelp(label: string): string | undefined {
  return STATE_HELP[normalize(label)];
}

interface ChangesViewProps {
  group: Group;
  changes: Change[];
  selected: Set<string>;
  results: Record<string, ItemResult>;
  loading: boolean;
  error: string | null;
  locked: boolean;
  scanning: boolean;
  maximo: boolean;
  onMaximo: (value: boolean) => void;
  onToggle: (id: string, checked: boolean) => void;
  onBulk: (ids: string[], checked: boolean) => void;
  onRescan: () => void;
}

export function ChangesView({
  group,
  changes,
  selected,
  results,
  loading,
  error,
  locked,
  scanning,
  maximo,
  onMaximo,
  onToggle,
  onBulk,
  onRescan,
}: ChangesViewProps) {
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState<RiskFilter>("all");
  const [showDone, setShowDone] = useState(false);

  const filtered = useMemo(() => {
    const needle = normalize(query.trim());
    return changes.filter((change) => {
      if (risk !== "all" && change.risk !== risk) return false;
      if (!needle) return true;
      return normalize(
        `${change.title ?? ""} ${change.description ?? ""} ${change.label} ${change.before} ${change.after}`,
      ).includes(needle);
    });
  }, [changes, query, risk]);

  const pendingRows = filtered.filter((change) => change.pending);
  const doneRows = filtered.filter((change) => !change.pending);

  const safeIds = pendingRows.filter((change) => change.risk === "safe").map((change) => change.id);
  const pendingIds = pendingRows.map((change) => change.id);
  const visibleIds = filtered.map((change) => change.id);
  const selectedPendingCount = pendingIds.filter((id) => selected.has(id)).length;
  const isNoneActive = selectedPendingCount === 0;
  const isAllActive = pendingIds.length > 0 && selectedPendingCount === pendingIds.length;
  const isSuggestedActive =
    safeIds.length > 0 &&
    selectedPendingCount === safeIds.length &&
    safeIds.every((id) => selected.has(id));
  const filtering = query.trim() !== "" || risk !== "all";
  const section = SECTION_META[group].nav;

  function selectOnlySafe() {
    const keep = new Set(safeIds);
    const toUncheck = pendingIds.filter((id) => !keep.has(id));
    if (toUncheck.length > 0) onBulk(toUncheck, false);
    if (safeIds.length > 0) onBulk(safeIds, true);
  }

  function clearFilters() {
    setQuery("");
    setRisk("all");
  }

  function renderRow(change: Change, index: number) {
    return (
      <ChangeRow
        key={change.id}
        change={change}
        index={index}
        checked={change.pending && selected.has(change.id)}
        result={results[change.id]}
        locked={locked}
        onToggle={onToggle}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-6 py-3">
        <div className="relative w-52">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <label htmlFor={`search-${group}`} className="sr-only">
            Buscar en {section}
          </label>
          <input
            id={`search-${group}`}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={locked}
            placeholder="Buscar"
            className="h-8 w-full rounded-[6px] border border-line-strong bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-dim transition-colors focus:border-accent/60 disabled:opacity-40"
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por riesgo"
          className="flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
        >
          {RISK_OPTIONS.map((option) => {
            const active = risk === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                disabled={locked}
                onClick={() => setRisk(option.value)}
                className={`relative h-7 rounded-[4px] px-2.5 text-[12px] transition-colors duration-150 disabled:opacity-40 ${
                  active ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="risk-filter-active"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[4px] bg-raised"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  />
                )}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>

        {group === "services" && (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <label htmlFor="maximo" className="text-xs text-muted">
              Modo máximo
            </label>
            <Switch.Root
              id="maximo"
              checked={maximo}
              onCheckedChange={onMaximo}
              disabled={locked}
              aria-label="Modo máximo"
              className="relative h-5 w-9 rounded-full border border-line-strong bg-raised transition-colors duration-150 data-[state=checked]:border-accent/70 data-[state=checked]:bg-accent/25 disabled:opacity-40"
            >
              <Switch.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-muted transition-transform duration-150 data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-accent" />
            </Switch.Root>
            <p className="max-w-64 text-[11px] leading-snug text-dim">
              Lo que iría a manual se deshabilita del todo; es más ligero, pero algunas funciones dejan de
              arrancar solas.
            </p>
          </div>
        )}

        <SelectionPresetBar
          layoutKey={`changes-${group}`}
          suggestedLabel="Solo seguros"
          suggestedCount={safeIds.length}
          allCount={pendingIds.length}
          selectedCount={selectedPendingCount}
          isSuggestedActive={isSuggestedActive}
          isAllActive={isAllActive}
          isNoneActive={isNoneActive}
          disabled={locked}
          onSelectSuggested={selectOnlySafe}
          onSelectAll={() => onBulk(pendingIds, true)}
          onSelectNone={() => onBulk(visibleIds, false)}
        />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-1.5 border-b border-line px-6 py-2 text-[11px] leading-snug text-muted">
        <span className="flex items-center gap-2">
          <Badge tone="safe">Seguro</Badge>
          No afecta funciones que uses a diario.
        </span>
        <span className="flex items-center gap-2">
          <Badge tone="risk">Agresivo</Badge>
          Puede desactivar algo que sí uses (por ejemplo, imprimir o escritorio remoto). Revísalo antes.
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-6 pb-28 pt-2">
          {error && (
            <div className="mt-2">
              <ErrorBanner message={error} onRetry={locked ? undefined : onRescan} />
            </div>
          )}

          {loading ? (
            <ListSkeleton rows={7} label={`Leyendo ${section.toLowerCase()} de Windows`} />
          ) : error && changes.length === 0 ? null : filtered.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={<SearchX className="size-4" />}
                title="Ningún cambio coincide"
                description="Prueba con otra palabra o quita los filtros de riesgo."
                action={
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<CircleCheck className="size-4" />}
                title={`Nada pendiente en ${section.toLowerCase()}`}
                description="Windows ya está como lo deja EZ-Tune. Vuelve a escanear si cambiaste algo en el sistema."
                action={
                  <Button variant="outline" size="sm" onClick={onRescan} disabled={locked}>
                    <RefreshCw className={`size-3.5 ${scanning ? "animate-spin" : ""}`} />
                    Volver a escanear
                  </Button>
                }
              />
            )
          ) : (
            <>
              {pendingRows.length > 0 && (
                <ul aria-label={`Cambios pendientes en ${section.toLowerCase()}`}>
                  {pendingRows.map((change, index) => renderRow(change, index))}
                </ul>
              )}

              {doneRows.length > 0 && (
                <div className={pendingRows.length > 0 ? "mt-4" : ""}>
                  <button
                    type="button"
                    onClick={() => setShowDone((value) => !value)}
                    aria-expanded={showDone}
                    className="flex h-8 w-full items-center gap-1.5 rounded-md px-1 text-xs text-muted transition-colors hover:text-ink"
                  >
                    <motion.span
                      animate={{ rotate: showDone ? 0 : -90 }}
                      transition={{ duration: 0.16, ease: EASE }}
                    >
                      <ChevronDown className="size-3.5" />
                    </motion.span>
                    Ya optimizados
                    <span className="text-dim">({doneRows.length})</span>
                    <span className="ml-2 h-px flex-1 bg-line" aria-hidden="true" />
                  </button>

                  <AnimatePresence initial={false}>
                    {showDone && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <ul aria-label="Cambios ya aplicados">
                          {doneRows.map((change, index) => renderRow(change, index))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ChangeRow({
  change,
  index,
  checked,
  result,
  locked,
  onToggle,
}: {
  change: Change;
  index: number;
  checked: boolean;
  result?: ItemResult;
  locked: boolean;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const delay = reduce || index >= 10 ? 0 : index * 0.018;
  const id = `pick-${change.id}`;
  // Sin title/description desde el backend, el nombre técnico hace de título.
  const title = change.title?.trim() || change.label;
  const description = change.description?.trim();
  const technical = title !== change.label;
  const stateNote =
    change.group === "services"
      ? [...new Set([change.before, change.after])]
          .map(stateHelp)
          .filter(Boolean)
          .join(" ")
      : "";
  const stateLine = (
    <>
      <span className={change.pending ? "text-muted" : "text-dim"}>{change.before}</span>
      <ArrowRight className="size-3 shrink-0 text-dim/70" aria-hidden="true" />
      <span className={change.pending ? "text-ink" : "text-dim"}>{change.after}</span>
    </>
  );

  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE, delay } }}
      className={`flex items-start gap-3 border-b border-line/70 py-2.5 pr-2 transition-colors ${
        change.pending ? "hover:bg-surface/50" : ""
      } ${checked ? "bg-accent/[0.06]" : ""}`}
    >
      <div className="grid size-7 shrink-0 place-items-center">
        <Checkbox
          id={id}
          checked={checked}
          disabled={!change.pending || locked}
          onCheckedChange={(value) => onToggle(change.id, value)}
          label={`Seleccionar ${change.label}`}
        />
      </div>

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label
            htmlFor={change.pending && !locked ? id : undefined}
            className={`max-w-full text-[13px] font-medium leading-snug ${
              change.pending ? (locked ? "text-ink" : "cursor-pointer text-ink") : "text-dim"
            }`}
          >
            {title}
          </label>
          <Badge tone={change.risk === "safe" ? "safe" : "risk"}>
            {change.risk === "safe" ? "Seguro" : "Agresivo"}
          </Badge>
          {!change.pending && <span className="text-[11px] text-dim">Ya está así</span>}
        </div>

        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
        )}

        {technical && (
          <Tip content="Nombre técnico">
            <span className="mt-0.5 block max-w-full break-all font-mono text-[11px] leading-4 text-dim">
              {change.label}
            </span>
          </Tip>
        )}

        {stateNote ? (
          <Tip content={stateNote}>
            <span
              tabIndex={0}
              className="mt-1 flex w-fit items-center gap-1.5 rounded-sm text-xs leading-4"
            >
              {stateLine}
            </span>
          </Tip>
        ) : (
          <span className="mt-1 flex items-center gap-1.5 text-xs leading-4">{stateLine}</span>
        )}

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
            <span className="truncate">{result.message}</span>
          </div>
        )}
      </div>
    </motion.li>
  );
}
