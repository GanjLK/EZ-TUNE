import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "./ui";

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = "Reintentar",
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="mb-3 flex flex-wrap items-start gap-x-2 gap-y-1.5 rounded-[6px] border border-danger/35 bg-danger/12 px-3 py-2 text-xs leading-relaxed text-danger"
    >
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
      <p className="min-w-0 flex-1">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="grid size-10 place-items-center rounded-md border border-line text-dim">
        {icon}
      </div>
      <h2 className="mt-3 text-sm font-medium text-ink">{title}</h2>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
