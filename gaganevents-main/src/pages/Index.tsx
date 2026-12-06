import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  ClipboardList,
  Gift,
  Heart,
  LayoutGrid,
  Music,
  Palette,
  Phone,
  Search,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { heroWedding, getImage } from "@/lib/images";
import { useCategories, useEvents, useHomepage, usePrimaryPhone } from "@/hooks/useEventsApi";
import type { Category, ServiceIcon } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import SectionHeader from "@/components/SectionHeader";
import EventCard from "@/components/EventCard";
import TestimonialSlider from "@/components/TestimonialSlider";
import LiveIndicator from "@/components/LiveIndicator";
import RatingStars from "@/components/RatingStars";
import { categoryLabel, formatAverage, formatCount } from "@/lib/format";
import { EmptyState, ErrorState, EventGridSkeleton } from "@/components/QueryStates";
import { Skeleton } from "@/components/ui/skeleton";
import { homeSeo } from "@/seo/pages";
import { SERVICES } from "@/seo/services";
import { SITE_URL, useSeo } from "@/seo/useSeo";

function summarize(categories: Category[] | undefined) {
  if (!categories) return null;
  const events = categories.reduce((s, c) => s + c.eventCount, 0);
  const ratings = categories.reduce((s, c) => s + c.rating.count, 0);
  const total = categories.reduce((s, c) => s + c.rating.average * c.rating.count, 0);
  return { events, ratings, average: ratings ? total / ratings : 0 };
}

const SERVICE_ICON_MAP: Record<ServiceIcon, LucideIcon> = {
  palette: Palette,
  utensils: UtensilsCrossed,
  clipboard: ClipboardList,
  sparkles: Sparkles,
  heart: Heart,
  camera: Camera,
  music: Music,
  star: Star,
  gift: Gift,
  users: Users,
};

/* ------------------------------------------------------------------ Hero */

function Hero() {
  const { hero } = useHomepage();
  const phone = usePrimaryPhone();
  const navigate = useNavigate();
  const categories = useCategories();
  const reduceMotion = useReducedMotion();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const totals = useMemo(() => summarize(categories.data), [categories.data]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (category) params.set("category", category);
    const qs = params.toString();
    navigate(`/events${qs ? `?${qs}` : ""}`);
  };

  return (
    <section className="relative isolate overflow-hidden bg-charcoal" aria-labelledby="hero-heading">
      <motion.img
        src={hero.image ? getImage(hero.image) : heroWedding}
        alt=""
        className="absolute inset-0 -z-10 h-full w-full object-cover"
        initial={reduceMotion ? false : { scale: 1.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-charcoal/95 via-charcoal/75 to-charcoal/30" />

      <div className="container mx-auto px-4 py-20 sm:px-6 md:py-28 lg:py-32">
        <motion.div
          className="max-w-2xl"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
        >
          {hero.eyebrow && <p className="eyebrow mb-4 text-gold-light">{hero.eyebrow}</p>}
          <h1 id="hero-heading" className="font-display text-4xl font-bold leading-[1.1] text-cream sm:text-5xl lg:text-6xl">
            {hero.title}
            {hero.highlight && (
              <>
                {" "}
                <span className="text-gold-gradient">{hero.highlight}</span>
              </>
            )}
          </h1>
          {hero.subtitle && <p className="mt-5 max-w-xl text-lg leading-relaxed text-cream/80">{hero.subtitle}</p>}

          <form
            role="search"
            aria-label="Search events"
            onSubmit={onSubmit}
            className="mt-8 flex flex-col gap-2 rounded-2xl bg-background p-2 shadow-2xl sm:flex-row sm:items-center"
          >
            <label htmlFor="hero-q" className="sr-only">
              Search events
            </label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
              <input
                id="hero-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                maxLength={100}
                placeholder={hero.searchPlaceholder || "Search events…"}
                className="h-12 w-full rounded-xl bg-transparent pl-11 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <label htmlFor="hero-category" className="sr-only">
              Category
            </label>
            <select
              id="hero-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={!categories.data}
              className="h-12 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70 sm:w-44"
            >
              <option value="">All categories</option>
              {categories.data?.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name || categoryLabel(c.slug)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gold-gradient px-6 font-semibold text-charcoal transition-all hover:shadow-gold"
            >
              Search <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div className="mt-6 flex min-h-[2rem] flex-wrap items-center gap-x-6 gap-y-3 text-sm text-cream/85">
            {categories.isPending ? (
              <>
                <Skeleton className="h-5 w-28 bg-white/15" />
                <Skeleton className="h-5 w-36 bg-white/15" />
              </>
            ) : totals ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <LayoutGrid size={16} className="text-gold-light" aria-hidden="true" />
                  {totals.events} curated {totals.events === 1 ? "event" : "events"}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Star size={16} className="fill-gold text-gold" aria-hidden="true" />
                  {totals.ratings
                    ? `${formatAverage(totals.average)} average from ${formatCount(totals.ratings)}`
                    : "No guest ratings yet"}
                </span>
              </>
            ) : null}
            {phone.href && (
              <a href={phone.href} className="inline-flex items-center gap-2 font-semibold text-gold-light underline-offset-4 hover:underline">
                <Phone size={16} aria-hidden="true" /> {phone.display}
              </a>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ Categories */

function CategoriesSection() {
  const { categories: copy } = useHomepage();
  const { data, isPending, isError, error, refetch } = useCategories();
  return (
    <section id="categories" className="bg-background py-20" aria-labelledby="categories-heading">
      <div className="container mx-auto px-4 sm:px-6">
        <SectionHeader
          id="categories-heading"
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
        />
        {isPending ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            <span className="sr-only">Loading categories…</span>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState title="Categories are unavailable" error={error} onRetry={() => refetch()} />
        ) : data.length === 0 ? (
          <EmptyState title="No categories yet" description="Categories appear automatically once events are published." />
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((c) => (
              <li key={c.slug}>
                <Link
                  to={`/events?category=${encodeURIComponent(c.slug)}`}
                  className="group relative flex h-56 overflow-hidden rounded-2xl shadow-luxury"
                >
                  <img
                    src={getImage(c.image, { width: 900 })}
                    alt={`${c.name || categoryLabel(c.slug)} event decoration`}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/40 to-transparent" />
                  <span className="relative mt-auto flex w-full items-end justify-between gap-3 p-6">
                    <span>
                      <span className="block font-display text-2xl font-bold text-cream">{c.name || categoryLabel(c.slug)}</span>
                      <span className="mt-1 block text-sm text-cream/85">
                        {c.eventCount} {c.eventCount === 1 ? "event" : "events"}
                        {c.rating.count > 0 && (
                          <>
                            {" · "}
                            <Star size={13} className="inline -translate-y-px fill-gold text-gold" aria-hidden="true" />{" "}
                            {formatAverage(c.rating.average)}
                            <span className="sr-only"> average rating</span>
                          </>
                        )}
                      </span>
                    </span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold text-charcoal transition-transform group-hover:translate-x-1" aria-hidden="true">
                      <ArrowRight size={18} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/events"
                className="group flex h-56 flex-col justify-between rounded-2xl border-2 border-dashed border-gold/40 bg-card p-6 transition-colors hover:border-gold hover:bg-accent/40"
              >
                <LayoutGrid className="text-gold-deep" size={28} aria-hidden="true" />
                <span>
                  <span className="block font-display text-2xl font-bold text-foreground">All events</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-gold-deep group-hover:gap-2">
                    Search &amp; filter everything <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------- Featured */

function FeaturedSection() {
  const { featured: copy } = useHomepage();
  const { data, isPending, isError, error, refetch } = useEvents({ featured: true, limit: 6 });
  return (
    <section id="featured" className="bg-accent/30 py-20" aria-labelledby="featured-heading">
      <div className="container mx-auto px-4 sm:px-6">
        <SectionHeader
          id="featured-heading"
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
          action={
            <Link to="/events" className="inline-flex items-center gap-2 font-semibold text-gold-deep hover:gap-3 transition-all">
              View all events <ArrowRight size={16} aria-hidden="true" />
            </Link>
          }
        />
        {isPending ? (
          <EventGridSkeleton count={3} />
        ) : isError ? (
          <ErrorState title="Featured events are unavailable" error={error} onRetry={() => refetch()} />
        ) : data.data.length === 0 ? (
          <EmptyState
            title="No featured events yet"
            description="Featured events will appear here once they're published."
            action={
              <Link to="/events" className="font-semibold text-gold-deep underline-offset-4 hover:underline">
                Browse all events
              </Link>
            }
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((event) => (
              <li key={event.id}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------- Live top rated */

function TopRatedSection() {
  const { ratings: copy } = useHomepage();
  const categories = useCategories();
  const topRated = useEvents({ sort: "rating", minRating: 1, limit: 5 });
  const totals = summarize(categories.data);

  return (
    <section id="ratings" className="bg-charcoal py-20 text-cream" aria-labelledby="ratings-heading">
      <div className="container mx-auto grid gap-12 px-4 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <LiveIndicator tone="dark" className="mb-5" />
          <h2 id="ratings-heading" className="font-display text-3xl font-bold leading-tight md:text-4xl">
            {copy.title}
          </h2>
          {copy.description && <p className="mt-4 leading-relaxed text-cream/75">{copy.description}</p>}
          {totals && totals.ratings > 0 && (
            <div className="mt-8 inline-flex items-center gap-4 rounded-2xl bg-white/5 px-6 py-4 ring-1 ring-white/10">
              <span className="font-display text-4xl font-bold text-gold-light">{formatAverage(totals.average)}</span>
              <span>
                <RatingStars value={totals.average} size={16} />
                <span className="mt-1 block text-sm text-cream/75">
                  Overall average · {formatCount(totals.ratings)}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {topRated.isPending ? (
            <div className="space-y-3" aria-busy="true">
              <span className="sr-only">Loading top rated events…</span>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 rounded-2xl bg-white/10" />
              ))}
            </div>
          ) : topRated.isError ? (
            <ErrorState title="Ratings are unavailable" error={topRated.error} onRetry={() => topRated.refetch()} className="bg-background" />
          ) : topRated.data.data.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 p-8 text-center">
              <Star className="mx-auto text-gold" size={28} aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold">No ratings yet</p>
              <p className="mt-1 text-sm text-cream/75">Open any event and be the first to rate it.</p>
              <Link to="/events" className="mt-4 inline-flex items-center gap-2 font-semibold text-gold-light hover:gap-3 transition-all">
                Browse events <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ol className="space-y-3" aria-label="Top rated events">
              {topRated.data.data.map((event, i) => (
                <li key={event.id}>
                  <Link
                    to={`/events/${event.slug}`}
                    className="group flex items-center gap-4 rounded-2xl bg-white/5 p-3 pr-5 ring-1 ring-white/10 transition-colors hover:bg-white/10"
                  >
                    <span className="w-6 text-center font-display text-lg font-bold text-gold-light" aria-hidden="true">
                      {i + 1}
                    </span>
                    <img src={getImage(event.heroImage, { width: 240 })} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-20" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-cream group-hover:text-gold-light">{event.title}</span>
                      <span className="block text-sm text-cream/70">{event.categoryName || categoryLabel(event.category)}</span>
                    </span>
                    <span className="text-right">
                      <span className="flex items-center justify-end gap-1.5 font-semibold">
                        <Star size={15} className="fill-gold text-gold" aria-hidden="true" />
                        {formatAverage(event.rating.average)}
                        <span className="sr-only"> out of 5</span>
                      </span>
                      <span className="block text-xs text-cream/70">{formatCount(event.rating.count)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Why us */

function WhyUsSection() {
  const { about } = useHomepage();
  return (
    <section className="bg-background py-20" aria-labelledby="about-heading">
      <div className="container mx-auto px-4 sm:px-6">
        <SectionHeader
          align="center"
          id="about-heading"
          eyebrow={about.eyebrow}
          title={about.title}
          description={about.description}
          className={about.services.length ? undefined : "mb-0"}
        />
        {about.services.length > 0 && (
        <ul className="grid gap-6 md:grid-cols-3">
          {about.services.map(({ icon, title, text }) => {
            const Icon = SERVICE_ICON_MAP[icon] ?? Sparkles;
            return (
            <li key={title} className="rounded-2xl bg-card p-6 shadow-luxury ring-1 ring-border/60">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold/15 text-gold-deep">
                <Icon size={22} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
            );
          })}
        </ul>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Page */

/* -------------------------------------------------------------- Services */

function ServicesSection() {
  return (
    <section id="services" className="bg-accent/30 py-20" aria-labelledby="services-heading">
      <div className="container mx-auto px-4 sm:px-6">
        <SectionHeader
          id="services-heading"
          eyebrow="Our services"
          title="Decoration & event services in Vijayawada"
          description="Wedding, reception and sangeet décor, destination weddings, catering and corporate events across Andhra Pradesh & Telangana."
          action={
            <Link to="/services" className="inline-flex items-center gap-2 font-semibold text-gold-deep hover:gap-3 transition-all">
              All services <ArrowRight size={16} aria-hidden="true" />
            </Link>
          }
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <li key={s.slug}>
              <Link
                to={`/${s.slug}`}
                className="group flex h-full flex-col rounded-2xl bg-card p-5 shadow-luxury ring-1 ring-border/60 transition-colors hover:ring-gold"
              >
                <h3 className="font-display text-lg font-semibold text-foreground">{s.name}</h3>
                <span className="mt-1 flex-1 text-sm text-muted-foreground">{s.summary}</span>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-deep group-hover:gap-2" aria-hidden="true">
                  Learn more <ArrowRight size={14} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function Index() {
  useSeo(homeSeo(SITE_URL));
  const { testimonials, cta } = useHomepage();
  const phone = usePrimaryPhone();
  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <Hero />
        <CategoriesSection />
        <FeaturedSection />
        <TopRatedSection />
        <ServicesSection />
        <WhyUsSection />

        <section id="testimonials" className="bg-accent/30 py-20" aria-labelledby="testimonials-heading">
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader align="center" id="testimonials-heading" eyebrow={testimonials.eyebrow} title={testimonials.title} />
            <TestimonialSlider />
          </div>
        </section>

        <section className="relative isolate overflow-hidden py-20" aria-labelledby="cta-heading">
          <img src={heroWedding} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-charcoal/85" />
          <div className="container mx-auto px-4 text-center sm:px-6">
            <h2 id="cta-heading" className="font-display text-3xl font-bold text-cream md:text-5xl">
              {cta.title}
            </h2>
            {cta.description && <p className="mx-auto mt-4 max-w-2xl text-lg text-cream/80">{cta.description}</p>}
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
                Browse events <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
