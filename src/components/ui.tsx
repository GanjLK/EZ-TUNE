import type { ButtonHTMLAttributes, ReactNode } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as Tooltip from "@radix-ui/react-tooltip";
import { motion, useReducedMotion } from "framer-motion";
import { Info } from "lucide-react";
import { EASE } from "../lib/motion";

type Variant = "primary" | "outline" | "ghost" | "quiet" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary:
    "border border-accent bg-accent font-semibold text-on-accent hover:bg-accent-hover disabled:hover:bg-accent",
  outline: "border border-line-strong bg-transparent text-ink hover:bg-raised",
  ghost: "border border-transparent text-muted hover:bg-raised hover:text-ink",
  quiet: "border border-transparent px-0 text-muted hover:text-ink",
  danger:
    "border border-danger/45 bg-danger/15 font-medium text-danger hover:bg-danger/25 disabled:hover:bg-danger/15",
};

const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-xs",
  md: "h-9 gap-2 px-3.5 text-[13px]",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "ghost", size = "md", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-[6px] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.985] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${variant === "quiet" ? "h-8 text-xs" : sizes[size]} ${className}`}
      {...props}
    />
  );
}

interface CheckboxProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label: string;
  id?: string;
}

export function Checkbox({ checked, onCheckedChange, disabled, label, id }: CheckboxProps) {
  const reduce = useReducedMotion();

  return (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      disabled={disabled}
      aria-label={label}
      className="grid size-4 shrink-0 place-items-center rounded-[4px] border border-line-strong bg-canvas transition-[background-color,border-color,transform] duration-150 active:scale-[0.94] motion-reduce:active:scale-100 data-[state=checked]:border-accent data-[state=checked]:bg-accent disabled:opacity-40"
    >
      <CheckboxPrimitive.Indicator>
        <svg viewBox="0 0 12 12" className="size-3 text-on-accent" fill="none" aria-hidden="true">
          <motion.path
            d="M2.5 6.2l2.3 2.3 4.7-4.9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 0.14, ease: EASE }}
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

type Tone = "safe" | "risk" | "danger" | "neutral" | "accent";

const tones: Record<Tone, string> = {
  safe: "bg-safe/12 text-safe",
  risk: "bg-risk/14 text-risk",
  danger: "bg-danger/14 text-danger",
  neutral: "bg-line/70 text-muted",
  accent: "bg-accent/15 text-accent-text",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium leading-none ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

const tipClass =
  "tip-motion z-[70] max-w-64 rounded-[6px] border border-line bg-raised px-2.5 py-2 text-xs leading-snug text-muted shadow-lg";

export function Tip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          style={{ transformOrigin: "var(--radix-tooltip-content-transform-origin)" }}
          className={tipClass}
        >
          {content}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Hint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tip content={children}>
      <button
        type="button"
        aria-label={label}
        className="grid size-5 place-items-center rounded-full text-dim transition-colors hover:text-ink"
      >
        <Info className="size-3.5" />
      </button>
    </Tip>
  );
}

/** Emblema geométrico de llanta aero-turbina con banda lateral Soft roja y buje center-lock. */
export function TireMark({
  className = "size-8",
  spinning = false,
  interactive = false,
}: {
  className?: string;
  spinning?: boolean;
  interactive?: boolean;
}) {
  const motionClass = spinning ? "progress-ring-spin" : interactive ? "tire-hover" : "";
  const spoke = "M29.8 25.8C29 20.4 31.6 15.6 36.1 13.7L39.1 15.1C35.7 18.1 34.4 21.6 34.6 25.8Z";

  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={`${className} ${motionClass}`}>
      <circle cx="32" cy="32" r="30" fill="#111316" />
      <circle cx="32" cy="32" r="29.2" stroke="#2E353E" strokeWidth="1.5" />
      <circle
        cx="32"
        cy="32"
        r="24.2"
        className="stroke-accent"
        strokeWidth="3.2"
        strokeDasharray="44 32.03"
        strokeDashoffset="11"
        strokeLinecap="round"
      />
      <circle
        cx="32"
        cy="32"
        r="24.2"
        stroke="#303843"
        strokeWidth="1.2"
        strokeDasharray="4 72.03"
        strokeDashoffset="-47"
        strokeLinecap="round"
      />
      <circle cx="32" cy="32" r="19" fill="#090A0C" />
      <g fill="#F2F1EE">
        <path d={spoke} />
        <path d={spoke} transform="rotate(72 32 32)" />
        <path d={spoke} transform="rotate(144 32 32)" />
        <path d={spoke} transform="rotate(216 32 32)" />
        <path d={spoke} transform="rotate(288 32 32)" />
      </g>
      <circle cx="32" cy="32" r="18.6" stroke="#C8CFD8" strokeWidth="1.8" />
      <circle cx="32" cy="32" r="7" fill="#16191D" stroke="#C8CFD8" strokeWidth="1.3" />
      <circle cx="32" cy="32" r="3.6" className="fill-accent" />
      <circle cx="32" cy="32" r="1.3" fill="#F2F1EE" />
    </svg>
  );
}
