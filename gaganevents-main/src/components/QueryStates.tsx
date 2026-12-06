import type { ReactNode } from "react";
import { AlertTriangle, RefreshCw, SearchX } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

export function ErrorState({
  title = "We couldn't load this content",
  error,
  onRetry,
  className,
  compact = false,
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-destructive/25 bg-destructive/5 text-center",
        compact ? "gap-2 p-5" : "gap-3 p-8",
        className,
      )}
    >
      <AlertTriangle className="text-destructive" size={compact ? 22 : 28} aria-hidden="true" />
      <p className="font-semibold text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:border-gold hover:text-gold-deep"
        >
          <RefreshCw size={14} aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center",
        className,
      )}
    >
      {icon ?? <SearchX className="text-gold-deep" size={28} aria-hidden="true" />}
      <p className="font-display text-xl font-semibold text-foreground">{title}</p>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}

export function EventGridSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading events…</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl bg-card shadow-luxury" aria-hidden="true">
          <Skeleton className="h-52 w-full rounded-none" />
          <div className="space-y-3 p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        </div>
      ))}
    </div>
  );
}
