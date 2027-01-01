import * as Dialog from "@radix-ui/react-dialog";
import { getCurrentWindow, ProgressBarStatus } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useLayoutEffect, useState } from "react";
import { Archive, CircleAlert, CircleCheck, CircleX, LoaderCircle, RotateCcw } from "lucide-react";
import { demoMode, onApplyProgress, type ApplyProgress } from "../api";
import { EASE, useReducedMotion } from "../lib/motion";
import { Button } from "./ui";

export interface ProgressSummary {
  ok: number;
  fail: number;
  okLabel: string;
  failLabel: string;
}

export interface Progress {
  kind: "apply" | "restore" | "remove" | "edge" | "chromium" | "brave" | "cleanup";
  title: string;
  stage: "running" | "done";
  log: string[];
  summary?: ProgressSummary;
  restart?: boolean;
  emptyNote?: string;
}

interface ProgressOverlayProps {
  progress: Progress | null;
  onClose: () => void;
  onShowBackups?: () => void;
}

const RUNNING_TEXT: Record<Exclude<Progress["kind"], "apply">, string> = {
  restore: "Reescribiendo los ajustes guardados. Puede tardar un minuto.",
  remove: "Quitando las apps seleccionadas. Puede tardar un minuto.",
  edge: "Eliminando Microsoft Edge y bloqueando su reinstalación. WebView2 se mantiene intacto.",
  chromium: "Descargando e instalando Ungoogled Chromium. Puede tardar unos minutos según tu conexión.",
  brave: "Descargando e instalando Brave. Puede tardar unos minutos según tu conexión.",
  cleanup: "Limpiando los archivos seleccionados. Los elementos en uso se omiten de forma segura.",
};

type Step = ApplyProgress["step"];
type StepKey = Exclude<Step, "done">;

const STEPS: { key: StepKey; label: string }[] = [
  { key: "backup", label: "Guardar respaldo" },
  { key: "restorePoint", label: "Crear punto de restauración" },
  { key: "apply", label: "Aplicar cambios" },
];

const STEP_NOTE: Partial<Record<StepKey, string>> = {
  restorePoint: "Puede tardar hasta un minuto",
};

const RING_RADIUS = 56;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const INNER_RADIUS = 45;

// Umbrales del avance por tiempo, para cuando el backend no emite eventos.
const STEP_STARTS = [0, 3000, 60000];

function timeStep(elapsed: number): StepKey {
  if (elapsed < STEP_STARTS[1]) return "backup";
  if (elapsed < STEP_STARTS[2]) return "restorePoint";
  return "apply";
}

// Avance estimado dentro del paso: se acerca al siguiente sin llegar a saltarlo.
function timeFraction(index: number, elapsed: number) {
  const span = index === 0 ? 3000 : index === 1 ? 57000 : 30000;
  return Math.min(0.9, Math.max(0, (elapsed - STEP_STARTS[index]) / span));
}

export function ProgressOverlay({ progress, onClose, onShowBackups }: ProgressOverlayProps) {
  const reduce = useReducedMotion();
  const running = progress?.stage === "running";
  const applyRunning = progress?.kind === "apply" && running;
  const applyDone = progress?.kind === "apply" && progress.stage === "done";
  const hasErrors = (progress?.summary?.fail ?? 0) > 0;
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState<{ run: Progress; event: ApplyProgress } | null>(null);
  const [holdDone, setHoldDone] = useState(false);

  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed(performance.now() - start), 500);
    return () => window.clearInterval(timer);
  }, [running, progress?.kind]);

  useEffect(() => {
    if (!applyRunning || !progress) return;
    const run = progress;
    setLive(null);
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void onApplyProgress((event) => {
      if (!disposed) setLive({ run, event });
    })
      .then((off) => {
        if (disposed) off();
        else unlisten = off;
      })
      .catch(() => {
        // Sin backend (navegador) no llega nada: manda el avance por tiempo.
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [applyRunning, progress]);

  // Deja ver la llanta completa un instante antes de pasar al resumen.
  useLayoutEffect(() => {
    if (!applyDone) {
      setHoldDone(false);
      return;
    }
    setHoldDone(true);
    const timer = window.setTimeout(() => setHoldDone(false), 600);
    return () => window.clearTimeout(timer);
  }, [applyDone]);

  const applying = applyRunning || holdDone;
  const liveEvent = live?.run === progress ? live.event : null;
  const step: Step = holdDone ? "done" : (liveEvent?.step ?? timeStep(elapsed));
  const stepIndex =
    step === "done" ? STEPS.length : Math.max(0, STEPS.findIndex((item) => item.key === step));
  const counts = liveEvent?.step === "apply" && liveEvent.total > 0 ? liveEvent : null;
  const fraction =
    step === "done" ? 1 : counts ? Math.min(1, counts.done / counts.total) : timeFraction(stepIndex, elapsed);
  const gauge = step === "done" ? 1 : Math.min(0.995, (stepIndex + fraction) / STEPS.length);
  const current = STEPS[Math.min(stepIndex, STEPS.length - 1)];
  const statusText = step === "done" ? "Terminando…" : `${current.label}…`;
  const activeLabel = liveEvent?.label?.trim() || "Aplicando los cambios seleccionados…";

  useEffect(() => {
    if (demoMode) return;
    const win = getCurrentWindow();
    if (!progress || !running) {
      void win.setProgressBar({ status: ProgressBarStatus.None }).catch(() => {});
      return;
    }
    if (progress.kind === "apply") {
      void win
        .setProgressBar({
          status: ProgressBarStatus.Normal,
          progress: Math.max(1, Math.min(100, Math.round(gauge * 100))),
        })
        .catch(() => {});
    } else {
      void win.setProgressBar({ status: ProgressBarStatus.Indeterminate }).catch(() => {});
    }
    return () => {
      void win.setProgressBar({ status: ProgressBarStatus.None }).catch(() => {});
    };
  }, [progress, running, gauge]);

  const description = progress
    ? progress.stage === "running"
      ? progress.kind === "apply"
        ? ""
        : RUNNING_TEXT[progress.kind]
      : progress.kind === "restore"
        ? "Terminó la restauración. Revisa el registro si algo falló."
        : progress.kind === "remove"
          ? "Terminó la operación. Revisa el resultado y el registro."
          : progress.kind === "edge"
            ? "Terminó el proceso sobre Microsoft Edge. Revisa el registro para ver el detalle."
            : progress.kind === "chromium"
              ? "Terminó la instalación de Ungoogled Chromium. Revisa el registro para ver el detalle."
              : hasErrors
                ? "Algunos cambios no se pudieron aplicar. El respaldo quedó guardado por si quieres volver atrás."
                : "Los cambios se aplicaron. El respaldo quedó guardado por si quieres volver atrás."
    : "";

  return (
    <Dialog.Root
      open={progress !== null}
      onOpenChange={(open) => {
        if (!open && !running && !holdDone) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay-motion fixed inset-0 z-50 bg-[color:var(--scrim)] backdrop-blur-[2px]" />
        <Dialog.Content
          asChild
          onEscapeKeyDown={(event) => {
            if (running || holdDone) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (running || holdDone) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (running || holdDone) event.preventDefault();
          }}
        >
          <div className="panel-host pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-6">
            <div className="panel-body pointer-events-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[10px] border border-line bg-raised p-5 shadow-2xl">
              <AnimatePresence mode="wait" initial={false}>
                {applying ? (
                  <motion.div
                    key="apply"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15, ease: EASE }}
                  >
                    <div className="text-center">
                      <Dialog.Title className="font-[family-name:var(--font-display)] text-[16px] font-bold leading-snug tracking-[-0.015em]">
                        {progress?.title}
                      </Dialog.Title>
                      <Dialog.Description
                        role="status"
                        aria-live="polite"
                        className="mt-1 text-xs leading-relaxed text-muted"
                      >
                        {statusText}
                      </Dialog.Description>
                    </div>

                    <div className="relative mx-auto mt-5 grid size-40 place-items-center">
                      <div aria-hidden className="progress-halo absolute inset-1 rounded-full" />
                      <svg viewBox="0 0 144 144" className="relative size-40" aria-hidden>
                        {/* Neumático exterior de caucho y borde de pisada */}
                        <circle cx="72" cy="72" r={RING_RADIUS} strokeWidth="14" className="fill-none stroke-canvas" />
                        <circle cx="72" cy="72" r="63.5" strokeWidth="1.2" className="fill-none stroke-line" />
                        <circle cx="72" cy="72" r={RING_RADIUS} strokeWidth="6" className="fill-none stroke-line" />
                        {/* Corona interior con 36 marcas de precisión */}
                        <circle
                          cx="72"
                          cy="72"
                          r={INNER_RADIUS}
                          strokeWidth="3"
                          strokeDasharray="1.5 6.35"
                          className="fill-none stroke-line-strong/45"
                        />
                        <g transform="rotate(-90 72 72)">
                          <motion.circle
                            cx="72"
                            cy="72"
                            r={RING_RADIUS}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={RING_LENGTH}
                            className="fill-none stroke-accent"
                            initial={{ strokeDashoffset: RING_LENGTH }}
                            animate={{ strokeDashoffset: RING_LENGTH * (1 - gauge) }}
                            transition={
                              reduce
                                ? { duration: 0.2, ease: "linear" }
                                : { type: "spring", stiffness: 80, damping: 20, mass: 0.9 }
                            }
                          />
                          {step !== "done" && !counts && (
                            <circle
                              cx="72"
                              cy="72"
                              r={RING_RADIUS}
                              strokeWidth="6"
                              strokeLinecap="round"
                              strokeDasharray={`${RING_LENGTH * 0.16} ${RING_LENGTH}`}
                              className="progress-ring-spin fill-none stroke-accent/55"
                            />
                          )}
                        </g>
                      </svg>

                      <div className="absolute inset-0 grid place-items-center">
                        <AnimatePresence mode="wait" initial={false}>
                          {step === "done" ? (
                            <motion.span
                              key="done"
                              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0 }}
                              transition={
                                reduce ? { duration: 0.2 } : { type: "spring", duration: 0.5, bounce: 0.22 }
                              }
                              className="text-safe"
                            >
                              <svg viewBox="0 0 24 24" className="size-11" aria-hidden>
                                <motion.path
                                  d="M5 12.5l4.2 4.2L19 7"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  initial={{ pathLength: 0 }}
                                  animate={{ pathLength: 1 }}
                                  transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
                                />
                              </svg>
                            </motion.span>
                          ) : counts ? (
                            <motion.div
                              key="count"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.15, ease: EASE }}
                              className="text-center"
                            >
                              <div className="text-2xl font-bold leading-none tabular-nums">
                                {counts.done}
                                <span className="text-base font-normal text-dim"> / {counts.total}</span>
                              </div>
                              <div className="mt-1 text-[10px] leading-none text-dim">cambios</div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="percent"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.15, ease: EASE }}
                              className="leading-none tabular-nums"
                            >
                              <span className="text-3xl font-bold">{Math.round(gauge * 100)}</span>
                              <span className="text-sm text-dim"> %</span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <div className="relative mx-auto mt-6 max-w-xs">
                      <ol className="relative">
                        {STEPS.map((item, index) => {
                          const state = stepIndex > index ? "done" : stepIndex === index ? "active" : "pending";
                          const note = state === "active" ? STEP_NOTE[item.key] : undefined;
                          return (
                            <motion.li
                              layout
                              key={item.key}
                              className="relative flex items-start gap-3 pb-4 last:pb-0"
                            >
                              {index < STEPS.length - 1 && (
                                <span
                                  aria-hidden
                                  className="absolute left-3 top-6 w-px -translate-x-1/2 bg-line"
                                  style={{ bottom: -12 }}
                                />
                              )}
                              {index < STEPS.length - 1 && (
                                <motion.span
                                  aria-hidden
                                  className="absolute left-3 top-6 w-px origin-top -translate-x-1/2 bg-accent"
                                  style={{ bottom: -12 }}
                                  animate={{ scaleY: Math.min(1, Math.max(0, stepIndex - index)) }}
                                  transition={reduce ? { duration: 0 } : { duration: 0.3, ease: EASE }}
                                />
                              )}
                              <span
                                className={`relative z-10 grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
                                  state === "done"
                                    ? "border-accent bg-accent text-on-accent"
                                    : state === "active"
                                      ? "border-accent/65 bg-accent/12 text-accent-text"
                                      : "border-line bg-canvas text-dim"
                                }`}
                              >
                                <AnimatePresence mode="wait" initial={false}>
                                  {state === "done" ? (
                                    <motion.svg
                                      key="done"
                                      viewBox="0 0 12 12"
                                      className="size-3"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.12 }}
                                      aria-hidden
                                    >
                                      <motion.path
                                        d="M2.6 6.3l2.3 2.3 4.5-4.8"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        initial={{ pathLength: 0 }}
                                        animate={{ pathLength: 1 }}
                                        transition={{ duration: reduce ? 0 : 0.28, ease: EASE }}
                                      />
                                    </motion.svg>
                                  ) : state === "active" ? (
                                    <motion.span
                                      key="active"
                                      className="relative grid size-4 place-items-center"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.12 }}
                                    >
                                      <span
                                        aria-hidden
                                        className="progress-step-pulse absolute inset-0 rounded-full border border-accent"
                                      />
                                      <span className="size-2 rounded-full bg-accent" />
                                    </motion.span>
                                  ) : (
                                    <motion.span
                                      key="pending"
                                      className="size-1.5 rounded-full bg-line-strong/70"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.12 }}
                                    />
                                  )}
                                </AnimatePresence>
                              </span>

                              <motion.div layout className="min-w-0 pt-0.5">
                                <div
                                  className={`text-xs font-medium leading-5 transition-colors duration-200 ${
                                    state === "active"
                                      ? "text-ink"
                                      : state === "done"
                                        ? "text-muted"
                                        : "text-dim"
                                  }`}
                                >
                                  {item.label}
                                </div>
                                <AnimatePresence initial={false}>
                                  {note && (
                                    <motion.div
                                      key="note"
                                      initial={{ opacity: 0, y: reduce ? 0 : -2 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.15, ease: EASE }}
                                      className="text-[11px] leading-5 text-dim"
                                    >
                                      {note}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </motion.div>
                            </motion.li>
                          );
                        })}
                      </ol>
                    </div>

                    <div className="mt-4 min-h-5">
                      <AnimatePresence mode="wait" initial={false}>
                        {step === "apply" && !holdDone && (
                          <motion.p
                            key={activeLabel}
                            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                            transition={{ duration: 0.15, ease: EASE }}
                            title={activeLabel}
                            className="truncate px-2 text-center text-xs leading-5 text-muted"
                          >
                            {activeLabel}
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15, ease: EASE }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-[6px] border ${
                          running
                            ? "border-accent/30 bg-accent/12 text-accent-text"
                            : hasErrors
                              ? "border-danger/35 bg-danger/12 text-danger"
                              : "border-safe/35 bg-safe/12 text-safe"
                        }`}
                      >
                        {running ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : hasErrors ? (
                          <CircleAlert className="size-4" />
                        ) : (
                          <CircleCheck className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Dialog.Title className="font-[family-name:var(--font-display)] text-[15px] font-bold leading-snug">
                          {progress?.title}
                        </Dialog.Title>
                        <Dialog.Description
                          aria-live={running ? "polite" : "off"}
                          className="mt-1 text-xs leading-relaxed text-muted"
                        >
                          {description}
                        </Dialog.Description>
                      </div>
                    </div>

                    {running && (
                      <div className="mt-4 h-1 overflow-hidden rounded-full bg-line/70">
                        <div className="progress-sweep h-full w-1/3 rounded-full bg-accent" />
                      </div>
                    )}

                    {!running && progress?.summary && (
                      <dl className="mt-4 grid grid-cols-2 gap-2">
                        <div className="rounded-[6px] border border-line bg-canvas px-3 py-2">
                          <dt className="text-[11px] leading-none text-dim">{progress.summary.okLabel}</dt>
                          <dd className="mt-1.5 text-xl font-semibold leading-none tabular-nums text-safe">
                            {progress.summary.ok}
                          </dd>
                        </div>
                        <div className="rounded-[6px] border border-line bg-canvas px-3 py-2">
                          <dt className="text-[11px] leading-none text-dim">{progress.summary.failLabel}</dt>
                          <dd
                            className={`mt-1.5 text-xl font-semibold leading-none tabular-nums ${
                              progress.summary.fail > 0 ? "text-danger" : "text-muted"
                            }`}
                          >
                            {progress.summary.fail}
                          </dd>
                        </div>
                      </dl>
                    )}

                    {!running && progress?.emptyNote && (
                      <p className="mt-3 flex items-start gap-2 rounded-[6px] border border-danger/30 bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger">
                        <CircleX className="mt-0.5 size-3.5 shrink-0" />
                        {progress.emptyNote}
                      </p>
                    )}

                    {!running && progress?.restart && (
                      <p className="mt-3 flex items-start gap-2 rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs leading-relaxed text-muted">
                        <RotateCcw className="mt-0.5 size-3.5 shrink-0 text-accent-text" />
                        Reinicia el equipo para que los cambios surtan efecto.
                      </p>
                    )}

                    {progress && progress.log.length > 0 && (
                      <div className="mt-4">
                        <div className="mb-1.5 text-[11px] text-dim">Registro</div>
                        <div className="max-h-56 overflow-y-auto rounded-[6px] border border-line bg-canvas p-3">
                          <ol
                            aria-live="polite"
                            className="space-y-1.5 font-mono text-[11px] leading-relaxed text-muted"
                          >
                            {progress.log.map((line, index) => (
                              <motion.li
                                key={`${index}-${line}`}
                                initial={{ opacity: 0, y: 3 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.18,
                                  ease: EASE,
                                  delay: reduce ? 0 : Math.min(index * 0.06, 1.2),
                                }}
                                className="break-words"
                              >
                                {line}
                              </motion.li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}

                    {!running && (
                      <div className="mt-5 flex justify-end gap-2">
                        {progress?.kind === "apply" && onShowBackups && (
                          <Button variant="outline" size="sm" onClick={onShowBackups}>
                            <Archive className="size-3.5" />
                            Ver respaldos
                          </Button>
                        )}
                        <Dialog.Close asChild>
                          <Button variant="primary" size="sm">
                            Cerrar
                          </Button>
                        </Dialog.Close>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
