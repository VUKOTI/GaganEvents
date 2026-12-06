import { Event } from "../models/Event.js";

const escapeXml = (s) =>
  String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

/** Only uploaded (absolute https) images can be listed; bundled images have build-specific paths. */
const isAbsoluteImage = (url) => typeof url === "string" && /^https:\/\//i.test(url);

/** Origin of the public site: SITE_URL when configured, otherwise the address the request came to. */
function originFor(req, siteUrl) {
  if (siteUrl) return siteUrl;
  return `${req.protocol}://${req.get("host")}`;
}

/**
 * GET /sitemap-events.xml (also /api/sitemap-events.xml): every published
 * event page, with its last change date and images (for Google Images).
 * Listed in /sitemap.xml, so new events reach search engines automatically.
 */
export function createSitemapHandler({ siteUrl = "" } = {}) {
  return async (req, res) => {
    const origin = originFor(req, siteUrl);
    const events = await Event.find({ published: true }, "slug title heroImage gallery updatedAt")
      .sort({ updatedAt: -1 })
      .limit(5000)
      .lean();

    const urls = events.map((e) => {
      const images = [e.heroImage, ...(e.gallery ?? [])].filter(isAbsoluteImage).slice(0, 10);
      return [
        "  <url>",
        `    <loc>${escapeXml(`${origin}/events/${e.slug}`)}</loc>`,
        e.updatedAt ? `    <lastmod>${new Date(e.updatedAt).toISOString().slice(0, 10)}</lastmod>` : "",
        ...images.map((src) => `    <image:image><image:loc>${escapeXml(src)}</image:loc></image:image>`),
        "  </url>",
      ]
        .filter(Boolean)
        .join("\n");
    });

    res.set("Content-Type", "application/xml; charset=utf-8");
    // Fresh enough for crawlers, cheap for the database.
    res.set("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
        `${urls.join("\n")}\n</urlset>\n`,
    );
  };
}
