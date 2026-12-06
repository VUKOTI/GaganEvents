import { Link, useParams } from "react-router-dom";
import { ArrowRight, Clock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/ScrollProgress";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import ContactCta from "@/components/seo/ContactCta";
import { ContentBlocks } from "@/components/seo/RichText";
import { getImage } from "@/lib/images";
import { formatPostDate } from "@/lib/format";
import { BLOG_POSTS, getBlogPost } from "@/seo/blog";
import { SERVICES } from "@/seo/services";
import { blogPostSeo } from "@/seo/pages";
import { SITE_URL, useSeo } from "@/seo/useSeo";
import NotFound from "./NotFound";

export default function BlogPost() {
  const { slug = "" } = useParams();
  const post = getBlogPost(slug);
  useSeo(post ? blogPostSeo(SITE_URL, post) : null);
  if (!post) return <NotFound />;

  const services = post.relatedServices.map((s) => SERVICES.find((x) => x.slug === s)).filter((s) => s !== undefined);
  const more = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <div className="min-h-screen bg-background">
      <ScrollProgress />
      <Navbar />
      <main id="main">
        <article>
          <header className="bg-accent/30 pb-10 pt-12 md:pt-16">
            <div className="container mx-auto max-w-3xl px-4 sm:px-6">
              <Breadcrumbs
                className="mb-6"
                items={[
                  { name: "Home", path: "/" },
                  { name: "Blog", path: "/blog" },
                  { name: post.title, path: `/blog/${post.slug}` },
                ]}
              />
              <h1 className="font-display text-3xl font-bold leading-tight text-foreground md:text-5xl">{post.title}</h1>
              <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>By the Gagan Events team</span>
                <span aria-hidden="true">·</span>
                <time dateTime={post.published}>{formatPostDate(post.published)}</time>
                <span aria-hidden="true">·</span>
                <Clock size={14} aria-hidden="true" /> {post.readingMinutes} min read
              </p>
            </div>
          </header>
          <div className="container mx-auto max-w-4xl px-4 sm:px-6">
            <img
              src={getImage(post.heroImage)}
              alt={post.title}
              className="-mt-2 aspect-[16/8] w-full rounded-2xl object-cover shadow-luxury"
            />
          </div>
          <div className="container mx-auto max-w-3xl px-4 py-12 sm:px-6">
            <ContentBlocks blocks={post.body} />
          </div>
        </article>

        {services.length > 0 && (
          <aside className="bg-accent/20 py-12" aria-labelledby="post-services-heading">
            <div className="container mx-auto max-w-3xl px-4 sm:px-6">
              <h2 id="post-services-heading" className="font-display text-2xl font-bold text-foreground">
                Related services
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {services.map((s) => (
                  <li key={s.slug}>
                    <Link
                      to={`/${s.slug}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-card p-4 font-semibold text-foreground ring-1 ring-border/60 hover:ring-gold"
                    >
                      {s.name} <ArrowRight size={16} className="text-gold-deep" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}

        <ContactCta />

        {more.length > 0 && (
          <aside className="bg-background py-16" aria-labelledby="more-posts-heading">
            <div className="container mx-auto max-w-3xl px-4 sm:px-6">
              <h2 id="more-posts-heading" className="font-display text-2xl font-bold text-foreground">
                More ideas &amp; guides
              </h2>
              <ul className="mt-4 space-y-3">
                {more.map((p) => (
                  <li key={p.slug}>
                    <Link to={`/blog/${p.slug}`} className="font-medium text-gold-deep underline-offset-4 hover:underline">
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </main>
      <Footer />
    </div>
  );
}
