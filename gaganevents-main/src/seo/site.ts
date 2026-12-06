/**
 * Business facts used for search metadata and structured data.
 *
 * Everything here comes from the site's own published copy (see
 * DEFAULT_HOMEPAGE in src/lib/siteContent.ts): nothing is invented. Fields we
 * could not verify (opening hours, geo coordinates, founding year, social
 * profiles) are left out on purpose; add them only once they are confirmed.
 *
 * This module is imported both by the browser bundle and by the build-time
 * prerenderer (vite.config.ts), so it must not use "@/" imports, window or
 * import.meta.env.
 */
import { DEFAULT_HOMEPAGE } from "../lib/siteContent";

const { contact } = DEFAULT_HOMEPAGE;

export const SITE_NAME = "Gagan Events";
export const PRIMARY_CITY = "Vijayawada";
export const REGION_LABEL = "Andhra Pradesh & Telangana";

export const BUSINESS = {
  name: SITE_NAME,
  description:
    "Wedding and event decoration, catering and end-to-end event management in Vijayawada, serving Andhra Pradesh and Telangana.",
  phones: contact.phones,
  email: contact.email,
  address: {
    streetAddress: "Jammichettu Road, Near ANR Towers, Prasadampadu",
    addressLocality: PRIMARY_CITY,
    addressRegion: "Andhra Pradesh",
    addressCountry: "IN",
  },
  areaServed: ["Andhra Pradesh", "Telangana"],
  logo: "https://res.cloudinary.com/dn7axjtio/image/upload/v1769065313/GAGAN_RENTALS_NEW_LOGO_-_VER_15_22-01-2026_jglzip.png",
  /** Official profiles. Add URLs here (and in the admin panel) once the accounts exist. */
  sameAs: [] as string[],
};

/** Social preview images (1200×630) in /public/og. */
export const OG_IMAGES = {
  wedding: "/og/wedding.jpg",
  corporate: "/og/corporate.jpg",
  decor: "/og/decor.jpg",
  catering: "/og/catering.jpg",
  sangeet: "/og/sangeet.jpg",
  beach: "/og/beach.jpg",
} as const;

export const DEFAULT_SEO = {
  title: "Gagan Events | Wedding Decorators & Event Planners, Vijayawada",
  description:
    "Wedding and marriage decoration, reception and sangeet décor, catering and corporate event management in Vijayawada, serving Andhra Pradesh & Telangana.",
  image: OG_IMAGES.wedding,
};

/** "https://site.com" + "/path" -> absolute URL (already-absolute URLs pass through). */
export function absoluteUrl(siteUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = siteUrl.replace(/\/+$/, "");
  if (path === "/" || path === "") return `${base}/`;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Normalise a configured site URL: https origin, no trailing slash. */
export function normalizeSiteUrl(raw: string | undefined, fallback = "https://gagan-events.vercel.app"): string {
  const value = (raw ?? "").trim();
  if (!value) return fallback;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return withScheme.replace(/\/+$/, "");
}
