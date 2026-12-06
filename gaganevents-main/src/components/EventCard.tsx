import { Link } from "react-router-dom";
import { ArrowRight, IndianRupee, Sparkles } from "lucide-react";
import type { EventSummary } from "@/lib/api";
import { getImage } from "@/lib/images";
import RatingStars from "@/components/RatingStars";
import { categoryLabel, formatAverage, formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

export function RatingInline({
  rating,
  className,
  tone = "light",
}: {
  rating: EventSummary["rating"];
  className?: string;
  tone?: "light" | "dark";
}) {
  const muted = tone === "dark" ? "text-cream/80" : "text-muted-foreground";
  if (!rating.count) {
    return <p className={cn("text-sm", muted, className)}>No ratings yet</p>;
  }
  return (
    <p className={cn("flex items-center gap-2 text-sm", className)}>
      <RatingStars value={rating.average} size={15} />
      <span className={cn("font-semibold", tone === "dark" ? "text-cream" : "text-foreground")}>
        {formatAverage(rating.average)}
      </span>
      <span className={muted}>({formatCount(rating.count)})</span>
    </p>
  );
}

export default function EventCard({ event, headingLevel = "h3" }: { event: EventSummary; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-luxury ring-1 ring-border/60 transition-all duration-300 hover:-translate-y-1 hover:shadow-gold focus-within:ring-2 focus-within:ring-ring">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img
          src={getImage(event.heroImage, { width: 900 })}
          alt={event.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/50 via-transparent to-transparent" />
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-background/95 px-3 py-1 text-xs font-semibold text-foreground shadow-sm">
            {event.categoryName || categoryLabel(event.category)}
          </span>
          {event.featured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-charcoal shadow-sm">
              <Sparkles size={12} aria-hidden="true" /> Featured
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <Heading className="font-display text-xl font-bold leading-snug text-foreground">
          <Link to={`/events/${event.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            {event.title}
          </Link>
        </Heading>
        {event.subtitle && <p className="mt-1 text-sm font-medium text-gold-deep">{event.subtitle}</p>}
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{event.shortDescription}</p>

        <div className="mt-auto pt-4">
          <RatingInline rating={event.rating} />
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
            {event.budgetRange ? (
              <span className="inline-flex items-center gap-1 text-foreground/80">
                <IndianRupee size={14} className="text-gold-deep" aria-hidden="true" />
                <span className="sr-only">Budget range: </span>
                {event.budgetRange.replace(/₹/g, "")}
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1 font-semibold text-gold-deep transition-all group-hover:gap-2" aria-hidden="true">
              Details <ArrowRight size={15} />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
