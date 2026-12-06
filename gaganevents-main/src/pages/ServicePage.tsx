import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ChevronDown, Phone } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import EventCard from "@/components/EventCard";
import SectionHeader from "@/components/SectionHeader";
import TestimonialSlider from "@/components/TestimonialSlider";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import ContactCta from "@/components/seo/ContactCta";
import { InlineText } from "@/components/seo/RichText";
import { useEvents, usePrimaryPhone } from "@/hooks/useEventsApi";
import { getImage } from "@/lib/images";
import { PROCESS_STEPS, SERVICES, type Service } from "@/seo/services";
import { serviceSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";

/** Real themes from the events API; the section is left out when there are none. */
function RelatedThemes({ events }: { events: NonNullable<Service["events"]> }) {
  const { data } = useEvents({ category: events.category, q: events.q, limit: 3, sort: "featured" });
  const items = data?.data ?? [];
  if (!items.length) return null;
  const more = events.category ? `/events?category=${encodeURIComponent(events.category)}` : events.q ? `/events?q=${encodeURIComponent(events.q)}` : "/events";
  return (
    <section className="bg-accent/30 py-16 md:py-20" aria-labelledby="themes-heading">
      <div className="container mx-auto px-4 sm:px-6">
        <SectionHeader
          id="themes-heading"
          eyebrow="Inspiration"
          title={events.heading}
          action={
            <Link to={more} className="inline-flex items-center gap-2 font-semibold text-gold-deep transition-all hover:gap-3">
              View all <ArrowRight size={16} aria-hidden="true" />
            </Link>
          }
        />
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function ServicePage({ service }: { service: Service }) {
  useSeo(serviceSeo(SITE_URL, service));
  const phone = usePrimaryPhone();
  const related = service.related.map((slug) => SERVICES.find((s) => s.slug === slug)).filter((s): s is Service => Boolean(s));

  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        {/* Hero */}
        <section className="relative isolate overflow-hidden bg-charcoal" aria-labelledby="service-heading">
          <img
            src={getImage(service.heroImage)}
            alt={service.h1}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-charcoal/95 via-charcoal/80 to-charcoal/40" />
          <div className="container mx-auto px-4 py-16 sm:px-6 md:py-24">
            <Breadcrumbs
              tone="dark"
              className="mb-8"
              items={[
                { name: "Home", path: "/" },
                { name: "Services", path: "/services" },
                { name: service.name, path: `/${service.slug}` },
              ]}
            />
            <p className="eyebrow mb-4 text-gold-light">{service.eyebrow}</p>
            <h1 id="service-heading" className="max-w-3xl font-display text-4xl font-bold leading-tight text-cream md:text-6xl">
              {service.h1}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-cream/85">{service.summary}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {phone.href && (
                <a
                  href={phone.href}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gold-gradient px-7 py-3.5 font-semibold text-charcoal transition-all hover:shadow-gold"
                >
                  <Phone size={17} aria-hidden="true" /> Call {phone.display}
                </a>
              )}
              <Link
                to="/events"
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-cream/40 px-7 py-3 font-semibold text-cream transition-colors hover:border-gold hover:text-gold-light"
              >
                Browse themes <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Introduction */}
        <section className="bg-background py-16 md:py-20">
          <div className="container mx-auto max-w-3xl space-y-5 px-4 text-lg leading-relaxed text-foreground/85 sm:px-6">
            {service.intro.map((p) => (
              <p key={p}>
                <InlineText text={p} />
              </p>
            ))}
          </div>
        </section>

        {/* What's included */}
        <section className="bg-accent/20 py-16 md:py-20" aria-labelledby="offerings-heading">
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader align="center" id="offerings-heading" eyebrow="What we do" title={service.offeringsHeading} />
            <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {service.offerings.map((o) => (
                <li key={o.title} className="rounded-2xl bg-card p-6 shadow-luxury ring-1 ring-border/60">
                  <CheckCircle2 className="text-gold-deep" size={24} aria-hidden="true" />
                  <h3 className="mt-4 font-display text-xl font-semibold text-foreground">{o.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    <InlineText text={o.text} />
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {service.events && <RelatedThemes events={service.events} />}

        {/* Process */}
        <section className="bg-background py-16 md:py-20" aria-labelledby="process-heading">
          <div className="container mx-auto px-4 sm:px-6">
            <SectionHeader align="center" id="process-heading" eyebrow="Simple process" title="How we work" />
            <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {PROCESS_STEPS.map((step, i) => (
                <li key={step.title} className="rounded-2xl border border-gold/25 bg-card p-6">
                  <span className="font-cinzel text-3xl font-bold text-gold-deep" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQs: native <details> keeps every answer in the page for search engines and screen readers. */}
        {service.faqs.length > 0 && (
          <section className="bg-accent/20 py-16 md:py-20" aria-labelledby="faq-heading">
            <div className="container mx-auto max-w-3xl px-4 sm:px-6">
              <SectionHeader align="center" id="faq-heading" eyebrow="Questions" title="Frequently asked questions" />
              <div className="space-y-3">
                {service.faqs.map((faq) => (
                  <details key={faq.q} className="group rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border/60 open:ring-gold/50">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                      <h3 className="text-base md:text-lg">{faq.q}</h3>
                      <ChevronDown size={18} className="shrink-0 text-gold-deep transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <p className="mt-3 leading-relaxed text-muted-foreground">
                      <InlineText text={faq.a} />
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Genuine testimonials from the admin panel (hidden when there are none). */}
        <section className="bg-background py-16 md:py-20" aria-label="Client testimonials">
          <div className="container mx-auto px-4 sm:px-6">
            <TestimonialSlider limit={6} hideWhenEmpty />
          </div>
        </section>

        <ContactCta title={`Plan your ${service.name.toLowerCase()} with Gagan Events`} image={getImage(service.heroImage)} />

        {/* Related services (internal links) */}
        {related.length > 0 && (
          <section className="bg-background py-16" aria-labelledby="related-heading">
            <div className="container mx-auto px-4 sm:px-6">
              <SectionHeader id="related-heading" eyebrow="Explore more" title="Related services" />
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {related.map((s) => (
                  <li key={s.slug}>
                    <Link
                      to={`/${s.slug}`}
                      className="group flex h-full flex-col rounded-2xl bg-card p-5 shadow-luxury ring-1 ring-border/60 transition-colors hover:ring-gold"
                    >
                      <span className="font-display text-lg font-semibold text-foreground">{s.name}</span>
                      <span className="mt-1 flex-1 text-sm text-muted-foreground">{s.summary}</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-deep group-hover:gap-2">
                        Learn more <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
