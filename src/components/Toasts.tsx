import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert, X } from "lucide-react";
import { EASE, useReducedMotion } from "../lib/motion";

export interface Toast {
  id: number;
  text: string;
}

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  const reduce = useReducedMotion();

  return (
    <div className="pointer-events-none fixed right-4 top-12 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout="position"
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 20, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE }}
            role="alert"
            className="toast-card pointer-events-auto relative overflow-hidden rounded-[8px] border border-danger/35 bg-raised p-3 shadow-xl"
          >
            <div className="flex items-start gap-2.5">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger" />
              <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink">{toast.text}</p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Cerrar aviso"
                className="-mr-0.5 -mt-0.5 grid size-5 shrink-0 place-items-center rounded text-dim transition-colors hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <span
              aria-hidden="true"
              className="toast-timer absolute inset-x-0 bottom-0 h-[2px] bg-danger/55"
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
