import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, MessageSquareQuote, Quote } from "lucide-react";
import { useTestimonials } from "@/hooks/useEventsApi";
import { EmptyState, ErrorState } from "@/components/QueryStates";
import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  /** Only show testimonials linked to this event. */
  eventSlug?: string;
  limit?: number;
  /** Hide the whole component when there are no testimonials (e.g. on detail pages). */
  hideWhenEmpty?: boolean;
}

export default function TestimonialSlider({ eventSlug, limit = 8, hideWhenEmpty = false }: Props) {
  const { data, isPending, isError, error, refetch } = useTestimonials({ event: eventSlug, limit });
  const [current, setCurrent] = useState(0);
  const reduceMotion = useReducedMotion();

  const testimonials = data ?? [];
  useEffect(() => {
    if (current >= testimonials.length) setCurrent(0);
  }, [current, testimonials.length]);

  if (isPending) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 text-center" aria-busy="true">
        <span className="sr-only">Loading testimonials…</span>
        <Skeleton className="mx-auto h-6 w-11/12" />
        <Skeleton className="mx-auto h-6 w-10/12" />
        <Skeleton className="mx-auto h-5 w-40" />
      </div>
    );
  }
  if (isError) {
    return <ErrorState title="Testimonials are unavailable" error={error} onRetry={() => refetch()} />;
  }
  if (testimonials.length === 0) {
    if (hideWhenEmpty) return null;
    return (
      <EmptyState
        icon={<MessageSquareQuote className="text-gold-deep" size={28} aria-hidden="true" />}
        title="No testimonials yet"
        description="Client stories will appear here as soon as they're published."
      />
    );
  }

  const t = testimonials[Math.min(current, testimonials.length - 1)];
  const go = (delta: number) => setCurrent((c) => (c + delta + testimonials.length) % testimonials.length);

  return (
    <section aria-roledescription="carousel" aria-label="Client testimonials" className="relative mx-auto max-w-3xl text-center">
      <Quote className="mx-auto mb-6 text-gold/40" size={44} aria-hidden="true" />
      <div className="flex min-h-[180px] items-center justify-center" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.figure
            key={t.id}
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -16 }}
            transition={{ duration: 0.4 }}
            aria-roledescription="slide"
            aria-label={`${current + 1} of ${testimonials.length}`}
          >
            <blockquote className="font-serif-accent text-2xl italic leading-relaxed text-foreground/90 md:text-3xl">
              “{t.message}”
            </blockquote>
            <figcaption className="mt-6">
              <span className="block font-display text-lg font-semibold text-foreground">{t.name}</span>
              {(t.role || (t.event && !eventSlug)) && (
                <span className="mt-1 block text-sm text-muted-foreground">
                  {t.role}
                  {t.role && t.event && !eventSlug && " · "}
                  {t.event && !eventSlug && (
                    <Link to={`/events/${t.event.slug}`} className="font-medium text-gold-deep underline-offset-4 hover:underline">
                      {t.event.title}
                    </Link>
                  )}
                </span>
              )}
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>

      {testimonials.length > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground/70 transition-all hover:border-gold hover:text-gold-deep"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <div className="flex gap-1">
            {testimonials.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrent(i)}
                aria-label={`Show testimonial ${i + 1} of ${testimonials.length}`}
                aria-current={i === current ? "true" : undefined}
                className="flex h-6 items-center px-1"
              >
                <span className={`block h-2.5 rounded-full transition-all ${i === current ? "w-6 bg-gold" : "w-2.5 bg-border"}`} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-foreground/70 transition-all hover:border-gold hover:text-gold-deep"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
