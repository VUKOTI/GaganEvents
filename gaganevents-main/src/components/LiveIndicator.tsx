import { useRealtimeStatus } from "@/hooks/useEventsApi";
import { cn } from "@/lib/utils";

const LABELS = {
  live: "Live updates on",
  connecting: "Connecting…",
  offline: "Live updates paused",
} as const;

/** Small badge reflecting the Socket.IO connection used for live ratings. */
export default function LiveIndicator({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const status = useRealtimeStatus();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
        tone === "light" ? "bg-card text-foreground/80 ring-1 ring-border" : "bg-white/10 text-cream/90 ring-1 ring-white/20",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {status === "live" && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        )}
        <span
          className={cn(
            "relative inline-flex h-2 w-2 rounded-full",
            status === "live" ? "bg-emerald-500" : status === "connecting" ? "bg-amber-500" : "bg-muted-foreground",
          )}
        />
      </span>
      {LABELS[status]}
    </span>
  );
}
