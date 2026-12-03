import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Check } from "lucide-react";
import { Button } from "./ui";

export interface ConfirmRequest {
  title: string;
  description: string;
  points?: string[];
  detail?: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  request: ConfirmRequest | null;
  onCancel: () => void;
}

export function ConfirmDialog({ request, onCancel }: ConfirmDialogProps) {
  return (
    <AlertDialog.Root
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay-motion fixed inset-0 z-50 bg-[color:var(--scrim)] backdrop-blur-[2px]" />
        <AlertDialog.Content asChild>
          <div className="panel-host pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-6">
            <div className="panel-body pointer-events-auto w-full max-w-sm rounded-[10px] border border-line bg-raised p-5 shadow-2xl">
              <AlertDialog.Title className="font-[family-name:var(--font-display)] text-[15px] font-bold leading-snug">
                {request?.title}
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-2 text-[13px] leading-relaxed text-muted">
                {request?.description}
              </AlertDialog.Description>
              {request?.points && (
                <ul className="mt-3 space-y-1.5 text-[13px] leading-snug text-muted">
                  {request.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-text" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
              {request?.detail && (
                <p
                  className={`mt-2 rounded-[6px] border px-2.5 py-2 text-xs leading-relaxed ${
                    request.danger
                      ? "border-danger/30 bg-danger/10 text-danger"
                      : "border-risk/30 bg-risk/10 text-risk"
                  }`}
                >
                  {request.detail}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <AlertDialog.Cancel asChild>
                  <Button variant="ghost" size="sm">
                    Cancelar
                  </Button>
                </AlertDialog.Cancel>
                <AlertDialog.Action asChild>
                  <Button
                    variant={request?.danger ? "danger" : "primary"}
                    size="sm"
                    onClick={() => request?.onConfirm()}
                  >
                    {request?.confirmLabel}
                  </Button>
                </AlertDialog.Action>
              </div>
            </div>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
