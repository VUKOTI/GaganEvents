import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import ContactCta from "@/components/seo/ContactCta";
import { getImage } from "@/lib/images";
import { SERVICES, SERVICES_HUB } from "@/seo/services";
import { servicesHubSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";

export default function Services() {
  useSeo(servicesHubSeo(SITE_URL));
  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <section className="bg-accent/30 py-16 md:py-20">
          <div className="container mx-auto px-4 sm:px-6">
            <Breadcrumbs className="mb-6" items={[{ name: "Home", path: "/" }, { name: "Services", path: "/services" }]} />
            <p className="eyebrow mb-3 text-gold-deep">What we offer</p>
            <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">{SERVICES_HUB.h1}</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{SERVICES_HUB.intro}</p>
          </div>
        </section>

        <section className="bg-background py-16" aria-label="All services">
          <div className="container mx-auto px-4 sm:px-6">
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {SERVICES.map((s) => (
                <li key={s.slug}>
                  <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-luxury ring-1 ring-border/60 transition-all hover:-translate-y-1 hover:shadow-gold">
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={getImage(s.heroImage)}
                        alt={s.h1}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h2 className="font-display text-2xl font-bold text-foreground">
                        <Link to={`/${s.slug}`} className="after:absolute after:inset-0 focus:outline-none">
                          {s.name}
                        </Link>
                      </h2>
                      <p className="mt-2 flex-1 text-muted-foreground">{s.summary}</p>
                      <span className="mt-4 inline-flex items-center gap-1 font-semibold text-gold-deep group-hover:gap-2" aria-hidden="true">
                        Learn more <ArrowRight size={15} />
                      </span>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <ContactCta />
      </main>
      <Footer />
    </div>
  );
}
