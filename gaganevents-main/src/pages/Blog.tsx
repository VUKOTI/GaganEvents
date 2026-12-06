import { Link } from "react-router-dom";
import { ArrowRight, Clock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import { getImage } from "@/lib/images";
import { formatPostDate } from "@/lib/format";
import { BLOG_INDEX, BLOG_POSTS } from "@/seo/blog";
import { blogIndexSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";

export default function Blog() {
  useSeo(blogIndexSeo(SITE_URL));
  const posts = [...BLOG_POSTS].sort((a, b) => b.published.localeCompare(a.published));
  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <section className="bg-accent/30 py-16 md:py-20">
          <div className="container mx-auto px-4 sm:px-6">
            <Breadcrumbs className="mb-6" items={[{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }]} />
            <p className="eyebrow mb-3 text-gold-deep">Blog</p>
            <h1 className="font-display text-4xl font-bold text-foreground md:text-5xl">{BLOG_INDEX.h1}</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{BLOG_INDEX.intro}</p>
          </div>
        </section>
        <section className="bg-background py-16" aria-label="Articles">
          <div className="container mx-auto px-4 sm:px-6">
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {posts.map((p) => (
                <li key={p.slug}>
                  <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-luxury ring-1 ring-border/60 transition-all hover:-translate-y-1 hover:shadow-gold">
                    <div className="aspect-[16/9] overflow-hidden">
                      <img
                        src={getImage(p.heroImage)}
                        alt={p.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <time dateTime={p.published}>{formatPostDate(p.published)}</time>
                        <span aria-hidden="true">·</span>
                        <Clock size={14} aria-hidden="true" /> {p.readingMinutes} min read
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-bold leading-snug text-foreground">
                        <Link to={`/blog/${p.slug}`} className="after:absolute after:inset-0 focus:outline-none">
                          {p.title}
                        </Link>
                      </h2>
                      <p className="mt-2 flex-1 text-muted-foreground">{p.description}</p>
                      <span className="mt-4 inline-flex items-center gap-1 font-semibold text-gold-deep group-hover:gap-2" aria-hidden="true">
                        Read article <ArrowRight size={15} />
                      </span>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
