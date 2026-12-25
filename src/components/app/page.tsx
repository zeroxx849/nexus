import type { LucideIcon } from "lucide-react";
import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-[1.8rem] font-semibold leading-tight tracking-[-0.045em] text-foreground [overflow-wrap:anywhere] sm:text-[2.1rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border/90 bg-card shadow-[0_2px_8px_oklch(0.3_0.02_60_/_0.025)]", className)}>
      <div className="flex flex-col gap-2 border-b border-border/80 bg-muted/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold tracking-[-0.015em] text-foreground">{title}</h2>
          {description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-muted/15 px-5 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-card shadow-sm"><Icon className="size-5 text-muted-foreground" aria-hidden /></span>
      <h3 className="mt-4 text-sm font-semibold tracking-tight text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] leading-6 text-muted-foreground">{description}</p>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Loading and failure states for anything read from local storage. */
export function DataState({ loading, error }: { loading: boolean; error: Error | null }) {
  if (error) {
    return (
      <div
        role="alert"
        className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm"
      >
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
        <div>
          <p className="font-medium text-foreground">Your local data could not be read</p>
          <p className="mt-1 text-muted-foreground">
            {error.message} Private browsing or blocked site storage can cause this. Reload the
            page to try again.
          </p>
        </div>
      </div>
    );
  }
  if (loading) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground" role="status">
        Loading from this device…
      </p>
    );
  }
  return null;
}