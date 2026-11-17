import { motion } from "framer-motion";
import { RefreshCw, Trash2 } from "lucide-react";
import { EASE } from "../lib/motion";
import { Button } from "./ui";

interface ActionBarProps {
  title: string;
  hint?: string;
  primaryLabel: string;
  secondaryLabel: string;
  danger?: boolean;
  locked: boolean;
  onPrimary: () => void;
  onSecondary: () => void;
}

export function ActionBar({
  title,
  hint,
  primaryLabel,
  secondaryLabel,
  danger,
  locked,
  onPrimary,
  onSecondary,
}: ActionBarProps) {
  return (
    <motion.div
      key="action-bar"
      initial={{ y: 18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 14, opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE }}
      className="fixed inset-x-0 bottom-0 z-30 pl-[228px]"
    >
      <div className="border-t border-line bg-raised px-6 py-3 shadow-[0_-10px_28px_rgba(0,0,0,0.38)]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <p className="text-[13px] font-medium leading-tight">{title}</p>
            {hint && (
              <p className="mt-0.5 text-[11px] leading-tight text-risk">{hint}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onSecondary} disabled={locked}>
              <RefreshCw className="size-3.5" />
              {secondaryLabel}
            </Button>
            <Button
              variant={danger ? "danger" : "primary"}
              onClick={onPrimary}
              disabled={locked}
            >
              {danger && <Trash2 className="size-3.5" />}
              {primaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
