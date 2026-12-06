import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, Search, X } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import EventCard from "@/components/EventCard";
import { categoryLabel } from "@/lib/format";
import LiveIndicator from "@/components/LiveIndicator";
import { EmptyState, ErrorState, EventGridSkeleton } from "@/components/QueryStates";
import { useCategories, useInfiniteEvents } from "@/hooks/useEventsApi";
import type { EventSort } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EVENTS_PAGE, eventsSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";

const SORT_OPTIONS: { value: EventSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "rating", label: "Highest rated" },
  { value: "newest", label: "Newest" },
  { value: "title", label: "Name (A–Z)" },
];

const PAGE_SIZE = 9;

export default function Events() {
  // Filtered views (?category=, ?q=) share the canonical /events URL, so they don't compete as duplicates.
  useSeo(eventsSeo(SITE_URL));
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const sortParam = params.get("sort") as EventSort | null;
  const sort: EventSort = SORT_OPTIONS.some((o) => o.value === sortParam) ? sortParam! : "featured";
  const topRatedOnly = params.get("rated") === "4";

  const [searchText, setSearchText] = useState(q);
  useEffect(() => setSearchText(q), [q]);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  };

  // Debounce typing so we don't query on every keystroke.
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === q) return;
    const t = window.setTimeout(() => update({ q: trimmed || null }), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const categories = useCategories();
  const events = useInfiniteEvents({
    q: q || undefined,
    category: category || undefined,
    sort,
    minRating: topRatedOnly ? 4 : undefined,
    limit: PAGE_SIZE,
  });

  const items = events.data?.pages.flatMap((p) => p.data) ?? [];
  const total = events.data?.pages[0]?.meta.total ?? 0;
  const hasFilters = Boolean(q || category || topRatedOnly);
  const clearFilters = () => {
    setSearchText("");
    setParams(sort !== "featured" ? { sort } : {}, { replace: true });
  };

  const chip = (active: boolean) =>
    cn(
      "rounded-full px-4 py-2 text-sm font-medium transition-colors ring-1",
      active ? "bg-charcoal text-cream ring-charcoal" : "bg-card text-foreground/80 ring-border hover:ring-gold",
    );

  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <section className="border-b border-border bg-accent/30 py-14" aria-labelledby="events-heading">
          <div className="container mx-auto px-4 sm:px-6">
            <p className="eyebrow mb-3 text-gold-deep">Our collection</p>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 id="events-heading" className="font-display text-4xl font-bold text-foreground md:text-5xl">
                  {EVENTS_PAGE.h1}
                </h1>
                <p className="mt-3 max-w-2xl text-muted-foreground">
                  Search our wedding and corporate event themes, filter by category and see live guest ratings.
                </p>
              </div>
              <LiveIndicator />
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-10 sm:px-6" aria-label="Event results">
          {/* Filters */}
          <div className="mb-8 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row">
              <div role="search" className="relative flex-1">
                <label htmlFor="events-search" className="sr-only">
                  Search events
                </label>
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
                <input
                  id="events-search"
                  type="search"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  maxLength={100}
                  placeholder="Search by name, style or keyword…"
                  className="h-12 w-full rounded-full border border-input bg-card pl-11 pr-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              <div className="flex gap-3">
                <label htmlFor="events-sort" className="sr-only">
                  Sort events
                </label>
                <select
                  id="events-sort"
                  value={sort}
                  onChange={(e) => update({ sort: e.target.value === "featured" ? null : e.target.value })}
                  className="h-12 flex-1 rounded-full border border-input bg-card px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:w-48 md:flex-none"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      Sort: {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
              <button type="button" className={chip(!category)} aria-pressed={!category} onClick={() => update({ category: null })}>
                All
              </button>
              {categories.data?.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  className={chip(category === c.slug)}
                  aria-pressed={category === c.slug}
                  onClick={() => update({ category: category === c.slug ? null : c.slug })}
                >
                  {c.name || categoryLabel(c.slug)} <span className="opacity-70">({c.eventCount})</span>
                </button>
              ))}
              {categories.isError && (
                <span className="text-sm text-destructive">
                  Categories couldn't load.{" "}
                  <button type="button" className="underline" onClick={() => categories.refetch()}>
                    Retry
                  </button>
                </span>
              )}
              <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
              <button
                type="button"
                className={chip(topRatedOnly)}
                aria-pressed={topRatedOnly}
                onClick={() => update({ rated: topRatedOnly ? null : "4" })}
              >
                ★ 4+ rated
              </button>
            </div>

            <div className="flex min-h-[1.5rem] items-center justify-between gap-4 text-sm text-muted-foreground">
              <p aria-live="polite">
                {events.isPending
                  ? "Loading events…"
                  : events.isError && !events.data
                    ? ""
                    : `${total} ${total === 1 ? "event" : "events"}${category ? ` in ${categories.data?.find((c) => c.slug === category)?.name ?? categoryLabel(category)}` : ""}${q ? ` matching “${q}”` : ""}`}
                {events.isFetching && !events.isPending && !events.isFetchingNextPage && (
                  <Loader2 size={14} className="ml-2 inline animate-spin" aria-label="Updating" />
                )}
              </p>
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 font-medium text-gold-deep hover:underline">
                  <X size={14} aria-hidden="true" /> Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Results */}
          {events.isPending ? (
            <EventGridSkeleton count={6} />
          ) : events.isError && !events.data ? (
            <ErrorState title="We couldn't load events" error={events.error} onRetry={() => events.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title={hasFilters ? "No events match your filters" : "No events published yet"}
              description={
                hasFilters
                  ? "Try a different search term or category."
                  : "Events will appear here as soon as they're added."
              }
              action={
                hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-full bg-charcoal px-5 py-2 text-sm font-semibold text-cream hover:bg-charcoal-light"
                  >
                    Clear filters
                  </button>
                )
              }
            />
          ) : (
            <>
              <ul className={cn("grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3", events.isPlaceholderData && "opacity-60")}>
                {items.map((event) => (
                  <li key={event.id}>
                    <EventCard event={event} headingLevel="h2" />
                  </li>
                ))}
              </ul>
              {events.hasNextPage && (
                <div className="mt-10 text-center">
                  <button
                    type="button"
                    onClick={() => events.fetchNextPage()}
                    disabled={events.isFetchingNextPage}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 font-semibold text-foreground hover:border-gold disabled:opacity-60"
                  >
                    {events.isFetchingNextPage && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                    {events.isFetchingNextPage ? "Loading…" : "Load more events"}
                  </button>
                </div>
              )}
              {events.isFetchNextPageError && (
                <ErrorState compact className="mt-6" title="Couldn't load more events" error={events.error} onRetry={() => events.fetchNextPage()} />
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
