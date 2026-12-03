import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./ui";

const STEPS = [
  {
    title: "Revisa lo que se va a cambiar",
    text: "Cada elemento muestra cómo está ahora y cómo quedará. Marca solo lo que quieras tocar.",
  },
  {
    title: "Aplica: antes se guarda un respaldo y un punto de restauración",
    text: "Nada cambia en tu equipo hasta que lo confirmas. El respaldo queda guardado por si acaso.",
  },
  {
    title: "Si algo falla, restaura desde Respaldos",
    text: "Ahí está la copia de los ajustes anteriores para volver a dejarlo como estaba.",
  },
];

interface WelcomeDialogProps {
  open: boolean;
  onClose: () => void;
}

export function WelcomeDialog({ open, onClose }: WelcomeDialogProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay-motion fixed inset-0 z-50 bg-[color:var(--scrim)] backdrop-blur-[2px]" />
        <Dialog.Content asChild>
          <div className="panel-host pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-6">
            <div className="panel-body pointer-events-auto w-full max-w-md rounded-[10px] border border-line bg-raised p-5 shadow-2xl">
              <Dialog.Title className="font-[family-name:var(--font-display)] text-[15px] font-bold leading-snug">
                Cómo funciona EZ-Tune
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-[13px] leading-relaxed text-muted">
                Tres pasos y ya. No se aplica nada sin que lo confirmes.
              </Dialog.Description>

              <ol className="mt-4 space-y-3.5">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-px grid size-5 shrink-0 place-items-center rounded-full border border-accent/35 bg-accent/12 font-mono text-[11px] leading-none text-accent-text"
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium leading-snug text-ink">{step.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <p className="mt-4 text-xs leading-relaxed text-muted">
                EZ-Tune detecta si el equipo es torre o portátil y protege lo que ese equipo
                necesita, como Wi-Fi, cámara o Bluetooth.
              </p>

              <div className="mt-5 flex justify-end">
                <Dialog.Close asChild>
                  <Button variant="primary" size="sm">
                    Entendido
                  </Button>
                </Dialog.Close>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
