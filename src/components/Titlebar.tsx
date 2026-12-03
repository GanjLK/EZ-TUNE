import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Search, Square, X } from "lucide-react";
import { demoMode } from "../api";

interface TitlebarProps {
  locked: boolean;
  onOpenPalette: () => void;
}

export function Titlebar({ locked, onOpenPalette }: TitlebarProps) {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    let unlisten: (() => void) | undefined;
    const win = getCurrentWindow();

    void win
      .isMaximized()
      .then((value) => {
        if (active) setMaximized(value);
      })
      .catch(() => {});

    void win
      .onResized(async () => {
        try {
          const next = await win.isMaximized();
          if (active) setMaximized(next);
        } catch {
          // Ignora errores transitorios al cerrar la ventana.
        }
      })
      .then((off) => {
        if (active) unlisten = off;
        else off();
      })
      .catch(() => {});

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  function dragWindow(event: React.MouseEvent<HTMLElement>) {
    if (demoMode || event.button !== 0 || event.detail >= 2) return;
    void getCurrentWindow().startDragging().catch(() => {});
  }

  function toggleMaximize() {
    if (demoMode) return;
    void getCurrentWindow().toggleMaximize().catch(() => {});
  }

  return (
    <header className="flex h-9 shrink-0 select-none items-center border-b border-line bg-rail">
      <div
        onMouseDown={dragWindow}
        onDoubleClick={toggleMaximize}
        className="hidden h-full shrink-0 md:block md:w-[228px] md:border-r md:border-line"
      />

      <div
        onMouseDown={dragWindow}
        onDoubleClick={toggleMaximize}
        className="flex h-full min-w-0 flex-1 items-center justify-center px-3"
      >
        <button
          type="button"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={onOpenPalette}
          disabled={locked}
          aria-label="Abrir paleta de comandos (Ctrl+K)"
          className="flex h-6 w-full max-w-xs items-center gap-2 rounded-[5px] border border-line bg-surface/85 px-2.5 text-[11.5px] text-muted transition-colors duration-150 hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Search className="size-3 shrink-0 text-dim" />
          <span className="min-w-0 flex-1 truncate text-left">Buscar o ir a…</span>
          <kbd className="rounded-[3px] border border-line bg-canvas px-1 py-px font-mono text-[10px] leading-none text-dim">
            Ctrl K
          </kbd>
        </button>
      </div>

      {!demoMode && (
        <div className="flex h-full shrink-0 items-center">
          <button
            type="button"
            onClick={() => void getCurrentWindow().minimize().catch(() => {})}
            aria-label="Minimizar ventana"
            className="grid h-full w-11 place-items-center text-muted transition-colors duration-100 hover:bg-raised hover:text-ink"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMaximize}
            aria-label={maximized ? "Restaurar ventana" : "Maximizar ventana"}
            className="grid h-full w-11 place-items-center text-muted transition-colors duration-100 hover:bg-raised hover:text-ink"
          >
            {maximized ? <Copy className="size-3" /> : <Square className="size-3" />}
          </button>
          <button
            type="button"
            onClick={() => void getCurrentWindow().close().catch(() => {})}
            aria-label="Cerrar aplicación"
            className="grid h-full w-11 place-items-center text-muted transition-colors duration-100 hover:bg-accent hover:text-on-accent"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </header>
  );
}
