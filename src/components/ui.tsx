import type { ButtonHTMLAttributes, ReactNode } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Check, Info } from "lucide-react";

type Variant = "primary" | "outline" | "ghost" | "quiet" | "danger";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary:
    "border border-brass bg-brass font-semibold text-on-brass hover:bg-brass-hover disabled:hover:bg-brass",
  outline: "border border-line-strong bg-transparent text-ink hover:bg-raised",
  ghost: "border border-transparent text-muted hover:bg-raised hover:text-ink",
  quiet: "border border-transparent px-0 text-muted hover:text-ink",
  danger:
    "border border-risk/40 bg-risk/15 text-risk hover:bg-risk/25 disabled:hover:bg-risk/15",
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
      className={`inline-flex items-center justify-center rounded-md transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${variant === "quiet" ? "h-8 text-xs" : sizes[size]} ${className}`}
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
  return (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      disabled={disabled}
      aria-label={label}
      className="grid size-4 shrink-0 place-items-center rounded-[4px] border border-line-strong bg-canvas transition-colors duration-150 data-[state=checked]:border-brass data-[state=checked]:bg-brass disabled:opacity-40"
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-3 text-on-brass" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

type Tone = "safe" | "risk" | "neutral" | "accent";

const tones: Record<Tone, string> = {
  safe: "bg-safe/10 text-safe",
  risk: "bg-risk/10 text-risk",
  neutral: "bg-line/60 text-muted",
  accent: "bg-brass/12 text-brass",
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
  "tip-motion z-[70] max-w-64 rounded-md border border-line bg-raised px-2.5 py-2 text-xs leading-snug text-muted shadow-lg";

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
