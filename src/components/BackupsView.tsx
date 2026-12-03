import { Archive, RotateCcw } from "lucide-react";
import type { BackupInfo } from "../api";
import { backupDate, plural } from "../lib/format";
import { CardSkeleton } from "./Skeletons";
import { EmptyState, ErrorBanner } from "./States";
import { Button } from "./ui";

interface BackupsViewProps {
  backups: BackupInfo[] | null;
  error: string | null;
  locked: boolean;
  onRestore: (backup: BackupInfo) => void;
  onReload: () => void;
}

export function BackupsView({
  backups,
  error,
  locked,
  onRestore,
  onReload,
}: BackupsViewProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="px-6 pb-10 pt-2">
        {error && <ErrorBanner message={error} onRetry={locked ? undefined : onReload} />}

        {backups === null ? (
          !error && <CardSkeleton cards={4} />
        ) : backups.length === 0 ? (
          <EmptyState
            icon={<Archive className="size-4" />}
            title="Todavía no hay respaldos"
            description="Se guarda uno cada vez que aplicas cambios, antes de tocar Windows. También puedes abrir la carpeta para revisarla."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {backups.map((backup) => {
              const date = backupDate(backup.name);
              const readable = backup.count === null;
              return (
                <li
                  key={backup.path}
                  className="card-lift flex flex-col rounded-lg border border-line bg-surface p-4"
                >
                  <div className="min-w-0">
                    <h2 className="text-[13px] font-medium leading-snug">
                      {date ? date.long : backup.name}
                    </h2>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] leading-none text-muted">
                      {date && <span>{date.time}</span>}
                      <span>
                        {backup.count === null
                          ? "Ajustes sin leer"
                          : plural(backup.count, "ajuste guardado", "ajustes guardados")}
                      </span>
                    </p>
                  </div>

                  {backup.error && (
                    <p className="mt-2 text-[11px] leading-snug text-danger" title={backup.error}>
                      No se pudo leer: {backup.error}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                    <span
                      className="min-w-0 truncate font-mono text-[10.5px] leading-4 text-dim"
                      title={backup.path}
                    >
                      {backup.name}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={locked || readable}
                      onClick={() => onRestore(backup)}
                      className="shrink-0"
                    >
                      <RotateCcw className="size-3.5" />
                      Restaurar
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
