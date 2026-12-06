import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, getErrorMessage } from "@/lib/api";
import type { RatingStatus } from "./adminApi";

export const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-[invalid=true]:border-destructive";

export const selectClass =
  "h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** Show an API error as a toast, including field details when present. */
export function toastError(error: unknown, fallbackTitle = "Something went wrong") {
  const details = error instanceof ApiError ? error.details.map((d) => d.message).join(" · ") : "";
  toast.error(error instanceof ApiError ? error.message : fallbackTitle, { description: details || getErrorMessage(error) });
}

/**
 * Put server-side validation messages on the matching form fields.
 * Returns true when at least one field error was applied.
 */
export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>) {
  if (!(error instanceof ApiError) || !error.details.length) return false;
  let applied = false;
  for (const d of error.details) {
    if (d.field && d.field !== "(root)") {
      setError(d.field as Path<T>, { type: "server", message: d.message });
      applied = true;
    }
  }
  return applied;
}

export function formatDate(value: string | null | undefined, withTime = false) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** Same rules as the server: lowercase words joined by single hyphens. */
export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export const STATUS_BADGE: Record<RatingStatus, { tone: "green" | "amber" | "gray"; label: string }> = {
  approved: { tone: "green", label: "Approved" },
  pending: { tone: "amber", label: "Pending" },
  hidden: { tone: "gray", label: "Hidden" },
};
