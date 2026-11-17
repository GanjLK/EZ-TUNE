import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert, X } from "lucide-react";
import { EASE } from "../lib/motion";

export interface Toast {
  id: number;
  text: string;
}

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: EASE }}
            role="alert"
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-risk/35 bg-raised p-3 shadow-xl"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-risk" />
            <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar aviso"
              className="-mr-0.5 -mt-0.5 grid size-5 shrink-0 place-items-center rounded text-dim transition-colors hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
