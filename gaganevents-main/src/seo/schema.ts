/**
 * schema.org structured data (JSON-LD) builders.
 *
 * Deliberately not generated:
 *  - AggregateRating / Review on the business: Google does not show review
 *    stars for reviews a business publishes about itself (self-serving
 *    reviews), and the site's guest ratings rate decoration themes, not the
 *    business.
 *  - Event: the "events" on this site are decoration themes, not dated
 *    public events with a start date and location, so they are not eligible.
 *  - Opening hours, geo coordinates and social profiles: not yet verified.
 */
import type { Faq } from "./content";
import { stripInline } from "./content";
import type { JsonLd } from "./head";
import type { BlogPost } from "./blog";
import type { Service } from "./services";
import { BUSINESS, SITE_NAME, absoluteUrl } from "./site";

export const businessId = (siteUrl: string) => `${absoluteUrl(siteUrl, "/")}#business`;
export const websiteId = (siteUrl: string) => `${absoluteUrl(siteUrl, "/")}#website`;

export function localBusinessSchema(siteUrl: string, image?: string): JsonLd {
  return {
    "@type": "LocalBusiness",
    "@id": businessId(siteUrl),
    name: BUSINESS.name,
    description: BUSINESS.description,
    url: absoluteUrl(siteUrl, "/"),
    logo: BUSINESS.logo,
    image: image ? absoluteUrl(siteUrl, image) : BUSINESS.logo,
    telephone: BUSINESS.phones[0],
    email: BUSINESS.email,
    address: { "@type": "PostalAddress", ...BUSINESS.address },
    areaServed: BUSINESS.areaServed.map((name) => ({ "@type": "State", name })),
    contactPoint: BUSINESS.phones.map((telephone) => ({
      "@type": "ContactPoint",
      telephone,
      contactType: "customer service",
      areaServed: "IN",
      availableLanguage: ["en", "te"],
    })),
    ...(BUSINESS.sameAs.length ? { sameAs: BUSINESS.sameAs } : {}),
  };
}

export function websiteSchema(siteUrl: string): JsonLd {
  return {
    "@type": "WebSite",
    "@id": websiteId(siteUrl),
    name: SITE_NAME,
    url: absoluteUrl(siteUrl, "/"),
    inLanguage: "en-IN",
    publisher: { "@id": businessId(siteUrl) },
  };
}

export function breadcrumbSchema(siteUrl: string, items: { name: string; path: string }[]): JsonLd {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(siteUrl, item.path),
    })),
  };
}

export function serviceSchema(siteUrl: string, service: Service): JsonLd {
  return {
    "@type": "Service",
    name: service.name,
    serviceType: service.name,
    description: service.description,
    url: absoluteUrl(siteUrl, `/${service.slug}`),
    image: absoluteUrl(siteUrl, service.ogImage),
    provider: { "@id": businessId(siteUrl) },
    areaServed: BUSINESS.areaServed.map((name) => ({ "@type": "State", name })),
  };
}

export function faqSchema(faqs: Faq[]): JsonLd {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: stripInline(f.a) },
    })),
  };
}

export function articleSchema(siteUrl: string, post: BlogPost): JsonLd {
  const url = absoluteUrl(siteUrl, `/blog/${post.slug}`);
  return {
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    image: absoluteUrl(siteUrl, post.ogImage),
    datePublished: post.published,
    dateModified: post.updated ?? post.published,
    inLanguage: "en-IN",
    mainEntityOfPage: url,
    url,
    author: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl(siteUrl, "/") },
    publisher: { "@id": businessId(siteUrl) },
  };
}
