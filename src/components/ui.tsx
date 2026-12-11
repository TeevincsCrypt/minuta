"use client";
import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Circle, CircleDashed, CircleSlash, Clock, Loader2, OctagonAlert, X } from "lucide-react";
import { cn, initials, relativeDue, daysUntil } from "@/lib/utils";
import type { EffectiveCommitmentStatus, TaskPriority, TaskStatus } from "@/lib/types";

// ---------------------------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------------------------

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13px] font-medium transition-[background,color,box-shadow,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-line focus-visible:ring-offset-1 focus-visible:ring-offset-bg disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink hover:brightness-110 shadow-[0_6px_16px_-6px_rgb(92_4_152/0.55)]",
        accent: "bg-accent-soft text-accent-text hover:bg-accent-soft/70 ring-1 ring-inset ring-accent-line/25",
        secondary: "bg-surface text-ink border border-line hover:border-line-strong hover:bg-surface-2 shadow-card",
        ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
        danger: "bg-bad text-white hover:bg-bad/90",
        link: "text-accent-text underline-offset-4 hover:underline px-0 h-auto",
        dark: "bg-ink text-bg hover:bg-ink/85 shadow-card",
      },
      size: {
        sm: "h-7 px-3",
        md: "h-8 px-3.5",
        lg: "h-11 px-5 text-sm",
        icon: "h-8 w-8",
        "icon-sm": "h-7 w-7",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, loading, children, disabled, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin" />}
          {children}
        </>
      )}
    </Comp>
  );
});

// ---------------------------------------------------------------------------------------------
// Surfaces & typography
// ---------------------------------------------------------------------------------------------

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-line bg-surface shadow-card", className)} {...props} />;
}

export function CardHeader({ title, description, action, icon, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-4 pt-4 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          {icon && <span className="text-ink-3 [&_svg]:size-4">{icon}</span>}
          {title}
        </h3>
        {description && <p className="mt-0.5 text-xs text-ink-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-xs font-semibold text-accent-text">{eyebrow}</div>}
        <h1 className="font-display text-[26px] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-3">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Badge({ className, tone = "neutral", children, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "good" | "warn" | "bad" | "info" | "accent" | "outline" }) {
  const tones = {
    neutral: "bg-surface-2 text-ink-2",
    good: "bg-good-soft text-good",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
    info: "bg-info-soft text-info",
    accent: "bg-accent-soft text-accent-text",
    outline: "border border-line text-ink-2",
  };
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-[5px] px-1.5 text-[11px] font-medium [&_svg]:size-3", tones[tone], className)} {...props}>
      {children}
    </span>
  );
}

export function SampleBadge() {
  return (
    <Badge tone="outline" title="Sample data for the demo workspace">
      Sample
    </Badge>
  );
}

export function Avatar({ name, color, size = 20, className }: { name: string; color?: string | null; size?: number; className?: string }) {
  return (
    <span
      title={name}
      className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-surface", className)}
      style={{ width: size, height: size, fontSize: Math.max(9, size * 0.42), background: color ?? "#71717a" }}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ people, max = 4 }: { people: { id: string; name: string; color: string }[]; max?: number }) {
  return (
    <div className="flex -space-x-1.5">
      {people.slice(0, max).map((p) => (
        <Avatar key={p.id} name={p.name} color={p.color} />
      ))}
      {people.length > max && (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-3 px-1 text-[10px] font-medium text-ink-2 ring-2 ring-surface">
          +{people.length - max}
        </span>
      )}
    </div>
  );
}

export function ProjectTag({ project }: { project: { name: string; color: string } | null }) {
  if (!project) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2">
      <span className="size-2 rounded-[3px]" style={{ background: project.color }} />
      {project.name}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------------------------

const COMMITMENT_STATUS: Record<EffectiveCommitmentStatus, { label: string; tone: "neutral" | "good" | "warn" | "bad" | "info"; icon: React.ReactNode }> = {
  open: { label: "Open", tone: "neutral", icon: <Circle /> },
  in_progress: { label: "In progress", tone: "info", icon: <CircleDashed /> },
  fulfilled: { label: "Fulfilled", tone: "good", icon: <CheckCircle2 /> },
  overdue: { label: "Overdue", tone: "bad", icon: <AlertTriangle /> },
  abandoned: { label: "Abandoned", tone: "neutral", icon: <CircleSlash /> },
};

export function CommitmentStatusBadge({ status }: { status: EffectiveCommitmentStatus }) {
  const s = COMMITMENT_STATUS[status] ?? COMMITMENT_STATUS.open;
  return (
    <Badge tone={s.tone}>
      {s.icon}
      {s.label}
    </Badge>
  );
}

const TASK_STATUS: Record<TaskStatus | "overdue", { label: string; tone: "neutral" | "good" | "warn" | "bad" | "info"; icon: React.ReactNode }> = {
  not_started: { label: "Not started", tone: "neutral", icon: <Circle /> },
  in_progress: { label: "In progress", tone: "info", icon: <CircleDashed /> },
  completed: { label: "Completed", tone: "good", icon: <CheckCircle2 /> },
  blocked: { label: "Blocked", tone: "warn", icon: <OctagonAlert /> },
  overdue: { label: "Overdue", tone: "bad", icon: <AlertTriangle /> },
};

export function TaskStatusBadge({ status, overdue }: { status: TaskStatus; overdue?: boolean }) {
  const s = TASK_STATUS[overdue && status !== "completed" && status !== "blocked" ? "overdue" : status];
  return (
    <Badge tone={s.tone}>
      {s.icon}
      {s.label}
    </Badge>
  );
}

export function PriorityMark({ priority }: { priority: TaskPriority }) {
  const bars = { low: 1, medium: 2, high: 3, urgent: 4 }[priority];
  return (
    <span className="inline-flex items-end gap-[2px]" title={`${priority[0].toUpperCase()}${priority.slice(1)} priority`} aria-label={`${priority} priority`}>
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn("w-[3px] rounded-[1px]", i <= bars ? (priority === "urgent" ? "bg-bad" : "bg-ink-2") : "bg-surface-3")}
          style={{ height: 4 + i * 2 }}
        />
      ))}
    </span>
  );
}

export function DueLabel({ date, done, className }: { date: string | null; done?: boolean; className?: string }) {
  const d = daysUntil(date);
  const tone = done ? "text-ink-3" : d === null ? "text-ink-4" : d < 0 ? "text-bad" : d <= 2 ? "text-warn" : "text-ink-3";
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs tabular-nums", tone, className)}>
      <Clock className="size-3" />
      {done && date ? `Was due ${relativeDue(date).replace(/^Due /, "").replace(/ overdue$/, " ago")}` : relativeDue(date)}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// Form controls
// ---------------------------------------------------------------------------------------------

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-9 w-full rounded-xl border border-line bg-surface px-2.5 text-[13px] text-ink placeholder:text-ink-4 shadow-card transition-colors focus:border-line-strong focus:outline-none focus:ring-2 focus:ring-accent-line/30",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] leading-relaxed text-ink placeholder:text-ink-4 shadow-card focus:border-line-strong focus:outline-none focus:ring-2 focus:ring-accent-line/30",
        className,
      )}
      {...props}
    />
  );
});

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-8 rounded-full border border-line bg-surface pl-3 pr-7 text-[13px] text-ink shadow-card focus:border-line-strong focus:outline-none focus:ring-2 focus:ring-accent-line/30",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-xs font-medium text-ink-2">
      <span>{children}</span>
      {hint && <span className="font-normal text-ink-4">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={cn("inline-flex h-8 items-center rounded-full border border-line bg-surface-2 p-0.5", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-full items-center gap-1.5 rounded-full px-3 text-xs font-medium text-ink-3 transition-colors hover:text-ink",
            value === o.value && "bg-surface text-ink shadow-card",
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="tabular-nums text-ink-4">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------------------------

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4", className)} />;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-surface-2 text-ink-3 [&_svg]:size-5">{icon}</div>}
      <div className="text-sm font-medium text-ink">{title}</div>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-3">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNote({ error, className, onRetry }: { error: unknown; className?: string; onRetry?: () => void }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className={cn("flex items-start gap-2 rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-[13px] text-bad", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button className="text-xs font-medium underline underline-offset-2" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function AINote({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p className={cn("text-[11px] leading-relaxed text-ink-4", className)}>
      {children ?? "AI-generated from recorded meeting data via Netlify AI Gateway. Observations are not independently verified."}
    </p>
  );
}

// ---------------------------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------------------------

export function Sheet({ open, onOpenChange, title, description, children, width = 520 }: { open: boolean; onOpenChange: (o: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; width?: number }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px] data-[state=open]:animate-fade-in" />
        <Dialog.Content
          className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-surface shadow-pop outline-none data-[state=open]:animate-fade-in"
          style={{ maxWidth: width }}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-[15px] font-semibold leading-snug text-ink">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-1 text-xs text-ink-3">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Details</Dialog.Description>}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Modal({ open, onOpenChange, title, description, children, footer, width = 480 }: { open: boolean; onOpenChange: (o: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: number }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] data-[state=open]:animate-fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] -translate-x-1/2 rounded-2xl border border-line bg-surface shadow-pop outline-none data-[state=open]:animate-fade-in"
          style={{ maxWidth: width }}
        >
          <div className="px-5 pt-5">
            <Dialog.Title className="text-[15px] font-semibold text-ink">{title}</Dialog.Title>
            {description ? <Dialog.Description className="mt-1 text-[13px] text-ink-3">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Dialog</Dialog.Description>}
          </div>
          <div className="px-5 py-4">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------------------------------------------------------------------------------------------
// Toasts (tiny, dependency-free)
// ---------------------------------------------------------------------------------------------

type Toast = { id: number; message: string; tone: "default" | "error" };
const ToastContext = React.createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => React.useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const push = React.useCallback((message: string, tone: Toast["tone"] = "default") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto animate-fade-in rounded-full px-4 py-2 text-[13px] font-medium shadow-pop",
              t.tone === "error" ? "bg-bad text-white" : "bg-ink text-bg",
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
