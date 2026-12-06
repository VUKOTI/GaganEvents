import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, IndianRupee, Phone, Play, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import AnimatedSection from "@/components/AnimatedSection";
import RatingPanel from "@/components/RatingPanel";
import TestimonialSlider from "@/components/TestimonialSlider";
import { RatingInline } from "@/components/EventCard";
import { categoryLabel } from "@/lib/format";
import { EmptyState, ErrorState } from "@/components/QueryStates";
import { useEvent, usePrimaryPhone, useTestimonials } from "@/hooks/useEventsApi";
import { ApiError } from "@/lib/api";
import { getImage, resolveImage } from "@/lib/images";
import { eventDetailSeo, notFoundSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";

const isSafeYoutubeEmbed = (url: string) =>
  /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]+/.test(url);

/** Testimonials linked to this event; the section is omitted when there are none. */
function EventTestimonials({ slug }: { slug: string }) {
  const { data, isError } = useTestimonials({ event: slug, limit: 5 });
  if (!isError && !data?.length) return null;
  return (
    <section className="bg-accent/25 py-16 md:py-20" aria-label="Client testimonials for this event">
      <div className="container mx-auto px-4 sm:px-6">
        <TestimonialSlider eventSlug={slug} limit={5} hideWhenEmpty />
      </div>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only">Loading event…</span>
      <Skeleton className="h-[50vh] w-full rounded-none" />
      <div className="container mx-auto space-y-4 px-4 py-16 sm:px-6">
        <Skeleton className="mx-auto h-5 w-2/3" />
        <Skeleton className="mx-auto h-5 w-1/2" />
        <Skeleton className="mx-auto h-5 w-3/5" />
      </div>
    </div>
  );
}

export default function EventDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: event, isPending, isError, error, refetch } = useEvent(slug);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const phone = usePrimaryPhone();

  const missing = isError && error instanceof ApiError && (error.isNotFound || error.code === "VALIDATION_ERROR");
  useSeo(
    event
      ? eventDetailSeo(SITE_URL, event, getImage(event.heroImage, { width: 1200 }))
      : missing
        ? notFoundSeo(`/events/${slug ?? ""}`)
        : null,
  );

  let body: ReactNode;
  if (isPending) {
    body = <DetailSkeleton />;
  } else if (isError) {
    body = (
      <div className="container mx-auto px-4 py-24 sm:px-6">
        {missing ? (
          <EmptyState
            title="Event not found"
            description="This event may have been renamed or is no longer available."
            action={
              <Link to="/events" className="inline-flex items-center gap-2 font-semibold text-gold-deep hover:underline">
                <ArrowLeft size={16} aria-hidden="true" /> Browse all events
              </Link>
            }
          />
        ) : (
          <ErrorState title="We couldn't load this event" error={error} onRetry={() => refetch()} />
        )}
      </div>
    );
  } else {
    const gallery = event.gallery.map((g) => resolveImage(g)).filter((src): src is string => Boolean(src));
    body = (
      <>
        {/* Hero */}
        <section className="relative isolate flex min-h-[60vh] items-end overflow-hidden md:min-h-[70vh]">
          <motion.img
            src={getImage(event.heroImage)}
            alt={`${event.title} decoration by Gagan Events`}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
            initial={reduceMotion ? false : { scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.4 }}
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-charcoal via-charcoal/50 to-charcoal/10" />
          <div className="container mx-auto px-4 pb-14 sm:px-6">
            <Link
              to="/events"
              className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-cream/80 transition-colors hover:text-gold-light"
            >
              <ArrowLeft size={16} aria-hidden="true" /> All events
            </Link>
            <p className="eyebrow mb-3 text-gold-light">{event.categoryName || categoryLabel(event.category)}</p>
            <h1 className="font-display text-4xl font-bold text-cream md:text-6xl">{event.title}</h1>
            {event.subtitle && <p className="mt-3 text-xl text-cream/85 md:text-2xl">{event.subtitle}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-cream">
              <a href="#ratings" className="rounded-full bg-black/35 px-4 py-2 backdrop-blur-sm hover:bg-black/50">
                <RatingInline rating={event.rating} tone="dark" />
              </a>
              {event.budgetRange && (
                <span className="inline-flex items-center gap-1.5 text-sm">
                  <IndianRupee size={15} className="text-gold-light" aria-hidden="true" />
                  <span className="sr-only">Budget range:</span> {event.budgetRange.replace(/₹/g, "")}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Overview */}
        {event.overview && (
          <section className="bg-background py-16 md:py-20">
            <div className="container mx-auto px-4 sm:px-6">
              <div className="mx-auto max-w-3xl text-center">
                <div className="gold-line-thick mx-auto mb-8 w-16" />
                <p className="text-lg leading-relaxed text-foreground/85 md:text-xl">{event.overview}</p>
              </div>
            </div>
          </section>
        )}

        {/* Feature sections */}
        {event.featureSections.map((feature, i) => (
          <section key={feature.subheading} className={`py-16 md:py-20 ${i % 2 === 0 ? "bg-accent/25" : "bg-background"}`}>
            <div className="container mx-auto px-4 sm:px-6">
              <div className={`flex flex-col items-center gap-10 lg:gap-14 ${i % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"}`}>
                <AnimatedSection direction={i % 2 === 0 ? "left" : "right"} className="w-full lg:w-1/2">
                  <div className="overflow-hidden rounded-2xl shadow-luxury">
                    <img
                      src={getImage(feature.image)}
                      alt={feature.subheading}
                      loading="lazy"
                      className="h-72 w-full object-cover transition-transform duration-700 hover:scale-105 md:h-96"
                    />
                  </div>
                </AnimatedSection>
                <AnimatedSection direction={i % 2 === 0 ? "right" : "left"} delay={0.15} className="lg:w-1/2">
                  <div className="gold-line-thick mb-6 w-12" />
                  <h2 className="mb-4 font-display text-2xl font-bold text-foreground md:text-3xl">{feature.subheading}</h2>
                  <p className="leading-relaxed text-muted-foreground md:text-lg">{feature.description}</p>
                </AnimatedSection>
              </div>
            </div>
          </section>
        ))}

        {/* Ratings */}
        <section id="ratings" className="bg-background py-16 md:py-20" aria-label="Ratings">
          <div className="container mx-auto px-4 sm:px-6">
            <RatingPanel slug={event.slug} title={event.title} />
          </div>
        </section>

        {/* Gallery */}
        {gallery.length > 0 && (
          <section className="bg-accent/25 py-16 md:py-20" aria-labelledby="gallery-heading">
            <div className="container mx-auto px-4 sm:px-6">
              <div className="mb-10 text-center">
                <p className="eyebrow mb-3 text-gold-deep">Gallery</p>
                <h2 id="gallery-heading" className="font-display text-3xl font-bold text-foreground md:text-4xl">
                  Visual inspiration
                </h2>
              </div>
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                {gallery.map((src, i) => (
                  <li key={`${src}-${i}`}>
                    <button
                      type="button"
                      onClick={() => setLightboxImg(src)}
                      className="group block w-full overflow-hidden rounded-xl"
                      aria-label={`Open gallery image ${i + 1} of ${gallery.length}`}
                    >
                      <img
                        src={src}
                        alt={`${event.title} – photo ${i + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="h-40 w-full object-cover transition-transform duration-500 group-hover:scale-110 md:h-64"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <Dialog open={!!lightboxImg} onOpenChange={(open) => !open && setLightboxImg(null)}>
          <DialogContent className="max-w-4xl border-none bg-transparent p-0 shadow-none [&>button:last-child]:hidden">
            <DialogTitle className="sr-only">{event.title} gallery image</DialogTitle>
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="absolute right-4 top-4 z-10 rounded-full bg-charcoal/60 p-2 text-cream"
              aria-label="Close image"
            >
              <X size={20} aria-hidden="true" />
            </button>
            {lightboxImg && <img src={lightboxImg} alt={`${event.title} gallery`} className="h-auto w-full rounded-xl" />}
          </DialogContent>
        </Dialog>

        {/* Highlights */}
        {event.highlights.length > 0 && (
          <section className="bg-background py-16 md:py-20" aria-labelledby="highlights-heading">
            <div className="container mx-auto px-4 sm:px-6">
              <h2 id="highlights-heading" className="mb-10 text-center font-display text-3xl font-bold text-foreground md:text-4xl">
                Highlights
              </h2>
              <ul className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {event.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-3 rounded-xl bg-card p-4 shadow-luxury ring-1 ring-border/60">
                    <CheckCircle2 className="mt-0.5 shrink-0 text-gold-deep" size={20} aria-hidden="true" />
                    <span className="text-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Decor details + budget */}
        {(event.decorDetails || event.budgetRange) && (
          <section className="bg-accent/25 py-16 md:py-20">
            <div className="container mx-auto grid max-w-5xl gap-6 px-4 sm:px-6 md:grid-cols-3">
              {event.decorDetails && (
                <div className="rounded-2xl bg-card p-8 shadow-luxury ring-1 ring-border/60 md:col-span-2">
                  <h2 className="mb-4 font-display text-2xl font-bold text-foreground">Décor details</h2>
                  <p className="leading-relaxed text-muted-foreground">{event.decorDetails}</p>
                </div>
              )}
              {event.budgetRange && (
                <div className="flex flex-col justify-center rounded-2xl border border-gold/30 bg-card p-8 text-center shadow-luxury">
                  <IndianRupee className="mx-auto mb-3 text-gold-deep" size={32} aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-foreground">Budget range</h2>
                  <p className="mt-2 font-cinzel text-2xl font-bold text-gold-deep">{event.budgetRange}</p>
                  <p className="mt-2 text-sm text-muted-foreground">Customisable to your requirements</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Timeline */}
        {event.timeline.length > 0 && (
          <section className="bg-background py-16 md:py-20" aria-labelledby="timeline-heading">
            <div className="container mx-auto px-4 sm:px-6">
              <h2 id="timeline-heading" className="mb-10 flex items-center justify-center gap-3 text-center font-display text-3xl font-bold text-foreground md:text-4xl">
                <Clock className="text-gold-deep" size={28} aria-hidden="true" /> Event timeline
              </h2>
              <ol className="relative mx-auto max-w-3xl space-y-6 border-l-2 border-gold/30 pl-8">
                {event.timeline.map((item) => (
                  <li key={item} className="relative">
                    <span className="absolute -left-[41px] top-1 h-4 w-4 rounded-full border-4 border-background bg-gold" aria-hidden="true" />
                    <p className="text-foreground/85">{item}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {/* Testimonials for this event (from the API; hidden when there are none) */}
        <EventTestimonials slug={event.slug} />

        {/* Video */}
        {isSafeYoutubeEmbed(event.youtubeEmbedLink) && (
          <section className="bg-background py-16 md:py-20" aria-labelledby="video-heading">
            <div className="container mx-auto max-w-4xl px-4 sm:px-6">
              <h2 id="video-heading" className="mb-8 flex items-center justify-center gap-3 font-display text-3xl font-bold text-foreground md:text-4xl">
                <Play className="text-gold-deep" size={28} aria-hidden="true" /> Watch the experience
              </h2>
              <div className="aspect-video overflow-hidden rounded-2xl shadow-luxury">
                <iframe
                  src={event.youtubeEmbedLink}
                  title={`${event.title} video`}
                  loading="lazy"
                  className="h-full w-full"
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          </section>
        )}

        {/* CTA */}
        <section className="relative isolate overflow-hidden py-20">
          <img src={getImage(event.heroImage)} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-charcoal/85" />
          <div className="container mx-auto px-4 text-center sm:px-6">
            <h2 className="font-display text-3xl font-bold text-cream md:text-5xl">Book this experience</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-cream/80">
              Let us bring {event.title} to life for your celebration. Contact us for a personalised consultation.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {phone.href && (
              <a
                href={phone.href}
                className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-8 py-3.5 font-semibold text-charcoal transition-all hover:shadow-gold"
              >
                <Phone size={17} aria-hidden="true" /> Call {phone.display}
              </a>
              )}
              <Link
                to="/events"
                className="inline-flex items-center gap-2 rounded-full border-2 border-cream/40 px-8 py-3 font-semibold text-cream transition-colors hover:border-gold hover:text-gold-light"
              >
                More events <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">{body}</main>
      <Footer />
    </div>
  );
}
