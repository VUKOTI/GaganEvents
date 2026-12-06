/**
 * Metadata for every public page. Page components call these with useSeo();
 * the build-time prerenderer calls the same functions for static pages.
 */
import { BLOG_INDEX, BLOG_POSTS, type BlogPost } from "./blog";
import type { PageSeo } from "./head";
import { SERVICES, SERVICES_HUB, type Service } from "./services";
import { DEFAULT_SEO, OG_IMAGES, SITE_NAME } from "./site";
import {
  articleSchema,
  breadcrumbSchema,
  faqSchema,
  localBusinessSchema,
  serviceSchema,
  websiteSchema,
} from "./schema";

const HOME = { name: "Home", path: "/" };

export function homeSeo(siteUrl: string): PageSeo {
  return {
    path: "/",
    title: DEFAULT_SEO.title,
    description: DEFAULT_SEO.description,
    image: DEFAULT_SEO.image,
    imageAlt: "Wedding stage decoration by Gagan Events",
    jsonLd: [localBusinessSchema(siteUrl, DEFAULT_SEO.image), websiteSchema(siteUrl)],
  };
}

export const EVENTS_PAGE = {
  path: "/events",
  title: "Wedding & Corporate Event Themes | Gagan Events",
  description:
    "Browse wedding and corporate event decoration themes by Gagan Events: temple, garden, beach, vintage and modern weddings, galas, launches and awards nights.",
  h1: "Wedding & Corporate Event Themes",
};

export function eventsSeo(siteUrl: string): PageSeo {
  return {
    path: EVENTS_PAGE.path,
    title: EVENTS_PAGE.title,
    description: EVENTS_PAGE.description,
    image: OG_IMAGES.wedding,
    jsonLd: [breadcrumbSchema(siteUrl, [HOME, { name: "Events", path: "/events" }])],
  };
}

export function eventDetailSeo(
  siteUrl: string,
  event: { slug: string; title: string; subtitle?: string; shortDescription?: string; overview?: string; categoryName?: string },
  image?: string,
): PageSeo {
  const path = `/events/${event.slug}`;
  const kind = event.categoryName ? ` – ${event.categoryName} Decoration` : "";
  return {
    path,
    title: `${event.title}${kind} | ${SITE_NAME}`,
    description: event.shortDescription || event.overview || event.subtitle || EVENTS_PAGE.description,
    image: image ?? OG_IMAGES.wedding,
    imageAlt: event.title,
    jsonLd: [breadcrumbSchema(siteUrl, [HOME, { name: "Events", path: "/events" }, { name: event.title, path }])],
  };
}

export function servicesHubSeo(siteUrl: string): PageSeo {
  return {
    path: SERVICES_HUB.path,
    title: SERVICES_HUB.title,
    description: SERVICES_HUB.description,
    image: OG_IMAGES.decor,
    jsonLd: [
      localBusinessSchema(siteUrl),
      breadcrumbSchema(siteUrl, [HOME, { name: "Services", path: SERVICES_HUB.path }]),
      {
        "@type": "ItemList",
        itemListElement: SERVICES.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: `${siteUrl}/${s.slug}` })),
      },
    ],
  };
}

export function serviceSeo(siteUrl: string, service: Service): PageSeo {
  const path = `/${service.slug}`;
  return {
    path,
    title: service.title,
    description: service.description,
    image: service.ogImage,
    imageAlt: service.h1,
    jsonLd: [
      localBusinessSchema(siteUrl),
      serviceSchema(siteUrl, service),
      ...(service.faqs.length ? [faqSchema(service.faqs)] : []),
      breadcrumbSchema(siteUrl, [HOME, { name: "Services", path: SERVICES_HUB.path }, { name: service.name, path }]),
    ],
  };
}

export function blogIndexSeo(siteUrl: string): PageSeo {
  return {
    path: BLOG_INDEX.path,
    title: BLOG_INDEX.title,
    description: BLOG_INDEX.description,
    image: OG_IMAGES.decor,
    jsonLd: [
      breadcrumbSchema(siteUrl, [HOME, { name: "Blog", path: BLOG_INDEX.path }]),
      {
        "@type": "Blog",
        name: `${SITE_NAME} Blog`,
        url: `${siteUrl}${BLOG_INDEX.path}`,
        blogPost: BLOG_POSTS.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${siteUrl}/blog/${p.slug}` })),
      },
    ],
  };
}

export function blogPostSeo(siteUrl: string, post: BlogPost): PageSeo {
  const path = `/blog/${post.slug}`;
  return {
    path,
    title: post.seoTitle,
    description: post.description,
    image: post.ogImage,
    imageAlt: post.title,
    type: "article",
    publishedTime: post.published,
    modifiedTime: post.updated ?? post.published,
    jsonLd: [
      articleSchema(siteUrl, post),
      breadcrumbSchema(siteUrl, [HOME, { name: "Blog", path: BLOG_INDEX.path }, { name: post.title, path }]),
    ],
  };
}

export function notFoundSeo(path = "/404"): PageSeo {
  return {
    path,
    title: `Page not found | ${SITE_NAME}`,
    description: "The page you're looking for doesn't exist or has moved.",
    noindex: true,
  };
}

/**
 * The generic shell served for URLs that are rendered in the browser (event
 * pages, admin). No noindex here: Google skips rendering pages whose initial
 * HTML says noindex, so event pages would never be indexed. The page itself
 * sets its canonical URL and title once it loads; /admin is kept out of
 * search by robots.txt and an X-Robots-Tag header.
 */
export function appShellSeo(): PageSeo {
  return { path: "/", title: SITE_NAME, description: DEFAULT_SEO.description, image: DEFAULT_SEO.image, canonical: false };
}
