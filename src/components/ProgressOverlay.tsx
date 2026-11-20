import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { Archive, CircleAlert, CircleCheck, CircleX, LoaderCircle, RotateCcw } from "lucide-react";
import { EASE } from "../lib/motion";
import { Button } from "./ui";

export interface ProgressSummary {
  ok: number;
  fail: number;
  okLabel: string;
  failLabel: string;
}

export interface Progress {
  kind: "apply" | "restore" | "remove";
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

const RUNNING_TEXT: Record<Progress["kind"], string> = {
  apply: "Guardando respaldo…",
  restore: "Reescribiendo los ajustes guardados. Puede tardar un minuto.",
  remove: "Quitando las apps seleccionadas. Puede tardar un minuto.",
};

// El respaldo es rápido; el punto de restauración es lo que tarda.
const APPLY_STAGES = [
  { at: 3000, text: "Creando punto de restauración (puede tardar hasta un minuto)…" },
  { at: 60000, text: "Aplicando cambios…" },
];

function runningText(kind: Progress["kind"], elapsed: number) {
  if (kind !== "apply") return RUNNING_TEXT[kind];
  let text = RUNNING_TEXT.apply;
  for (const stage of APPLY_STAGES) {
    if (elapsed >= stage.at) text = stage.text;
  }
  return text;
}

export function ProgressOverlay({ progress, onClose, onShowBackups }: ProgressOverlayProps) {
  const reduce = useReducedMotion();
  const running = progress?.stage === "running";
  const hasErrors = (progress?.summary?.fail ?? 0) > 0;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed(performance.now() - start), 1000);
    return () => window.clearInterval(timer);
  }, [running, progress?.kind]);

  const description = progress
    ? progress.stage === "running"
      ? runningText(progress.kind, elapsed)
      : progress.kind === "restore"
        ? "Terminó la restauración. Revisa el registro si algo falló."
        : progress.kind === "remove"
          ? "Terminó la operación. Revisa el resultado y el registro."
          : hasErrors
            ? "Algunos cambios no se pudieron aplicar. El respaldo quedó guardado por si quieres volver atrás."
            : "Los cambios se aplicaron. El respaldo quedó guardado por si quieres volver atrás."
    : "";

  return (
    <Dialog.Root
      open={progress !== null}
      onOpenChange={(open) => {
        if (!open && !running) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay-motion fixed inset-0 z-50 bg-[color:var(--scrim)] backdrop-blur-[2px]" />
        <Dialog.Content
          asChild
          onEscapeKeyDown={(event) => {
            if (running) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (running) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (running) event.preventDefault();
          }}
        >
          <div className="panel-host pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-6">
            <div className="panel-body pointer-events-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-raised p-5 shadow-2xl">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border ${
                    running
                      ? "border-brass/30 bg-brass/10 text-brass"
                      : hasErrors
                        ? "border-risk/30 bg-risk/10 text-risk"
                        : "border-safe/30 bg-safe/10 text-safe"
                  }`}
                >
                  {running ? (
                    <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
                  ) : hasErrors ? (
                    <CircleAlert className="size-4" />
                  ) : (
                    <CircleCheck className="size-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="text-[15px] font-semibold leading-snug">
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
                  <div className="progress-sweep h-full w-1/3 rounded-full bg-brass" />
                </div>
              )}

              {!running && progress?.summary && (
                <dl className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-md border border-line bg-canvas px-3 py-2">
                    <dt className="text-[11px] leading-none text-dim">{progress.summary.okLabel}</dt>
                    <dd className="mt-1.5 text-xl font-semibold leading-none tabular-nums text-safe">
                      {progress.summary.ok}
                    </dd>
                  </div>
                  <div className="rounded-md border border-line bg-canvas px-3 py-2">
                    <dt className="text-[11px] leading-none text-dim">{progress.summary.failLabel}</dt>
                    <dd
                      className={`mt-1.5 text-xl font-semibold leading-none tabular-nums ${
                        progress.summary.fail > 0 ? "text-risk" : "text-muted"
                      }`}
                    >
                      {progress.summary.fail}
                    </dd>
                  </div>
                </dl>
              )}

              {!running && progress?.emptyNote && (
                <p className="mt-3 flex items-start gap-2 rounded-md border border-risk/25 bg-risk/10 px-3 py-2 text-xs leading-relaxed text-risk">
                  <CircleX className="mt-0.5 size-3.5 shrink-0" />
                  {progress.emptyNote}
                </p>
              )}

              {!running && progress?.restart && (
                <p className="mt-3 flex items-start gap-2 rounded-md border border-line bg-canvas px-3 py-2 text-xs leading-relaxed text-muted">
                  <RotateCcw className="mt-0.5 size-3.5 shrink-0 text-brass" />
                  Reinicia el equipo para que los cambios surtan efecto.
                </p>
              )}

              {progress && progress.log.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 text-[11px] text-dim">Registro</div>
                  <div className="max-h-56 overflow-y-auto rounded-md border border-line bg-canvas p-3">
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
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
