import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  value: number;
  size?: number;
  className?: string;
  /** Override the accessible label (defaults to "Rated X out of 5"). */
  label?: string;
}

/** Read-only star display supporting fractional values. */
export default function RatingStars({ value, size = 16, className, label }: Props) {
  const clamped = Math.max(0, Math.min(5, value || 0));
  return (
    <span
      role="img"
      aria-label={label ?? `Rated ${clamped.toFixed(1)} out of 5`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, clamped - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }} aria-hidden="true">
            <Star size={size} className="absolute inset-0 text-gold/35" strokeWidth={1.5} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} className="fill-gold text-gold" strokeWidth={1.5} />
            </span>
          </span>
        );
      })}
    </span>
  );
}
