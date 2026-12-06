import heroWedding from "@/assets/hero-wedding.webp";
import heroCorporate from "@/assets/hero-corporate.webp";
import templeTheme from "@/assets/TempleTheme.webp";
import themeRajasthani from "@/assets/theme-rajasthani.webp";
import themeGarden from "@/assets/theme-garden.webp";
import themeBeach from "@/assets/theme-beach.webp";
import themeModern from "@/assets/theme-modern.webp";
import themeSangeet from "@/assets/theme-sangeet.webp";
import themeVintage from "@/assets/theme-vintage.webp";
import themeForest from "@/assets/theme-forest.webp";
import themeTechLaunch from "@/assets/theme-tech-launch.webp";
import themeAwards from "@/assets/theme-awards.webp";
import themeRooftop from "@/assets/theme-rooftop.webp";
import featureMandap from "@/assets/feature-mandap.webp";
import featureTable from "@/assets/feature-table.webp";
import featureFlorals from "@/assets/feature-florals.webp";
import featureLighting from "@/assets/feature-lighting.webp";
import featureEntrance from "@/assets/feature-entrance.webp";
import featureCatering from "@/assets/feature-catering.webp";

/**
 * Events stored in MongoDB reference images either by one of these bundled
 * asset keys or by an absolute URL (e.g. a CDN upload).
 */
const imageMap: Record<string, string> = {
  "hero-wedding": heroWedding,
  "hero-corporate": heroCorporate,
  TempleTheme: templeTheme,
  "theme-rajasthani": themeRajasthani,
  "theme-garden": themeGarden,
  "theme-beach": themeBeach,
  "theme-modern": themeModern,
  "theme-sangeet": themeSangeet,
  "theme-vintage": themeVintage,
  "theme-forest": themeForest,
  "theme-tech-launch": themeTechLaunch,
  "theme-awards": themeAwards,
  "theme-rooftop": themeRooftop,
  "feature-mandap": featureMandap,
  "feature-table": featureTable,
  "feature-florals": featureFlorals,
  "feature-lighting": featureLighting,
  "feature-entrance": featureEntrance,
  "feature-catering": featureCatering,
};

/** Image names bundled with the site, offered as suggestions in the admin panel. */
export const IMAGE_KEYS = Object.keys(imageMap);

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/)/i;

/**
 * Serve Cloudinary uploads in the best format and quality for each browser
 * (WebP/AVIF, automatic compression), optionally resized. Other URLs pass
 * through unchanged.
 */
export function optimizeImageUrl(url: string, width?: number): string {
  const transform = ["f_auto", "q_auto", ...(width ? [`c_limit,w_${Math.round(width)}`] : [])].join(",");
  return url.replace(CLOUDINARY_UPLOAD, `$1${transform}/$2`);
}

/** Resolve an image key or URL; returns undefined when it can't be resolved. */
export function resolveImage(key: string | undefined | null, opts: { width?: number } = {}): string | undefined {
  if (!key) return undefined;
  if (/^https:\/\//i.test(key)) return optimizeImageUrl(key, opts.width);
  if (key.startsWith("/")) return key;
  return imageMap[key];
}

/** Resolve an image, falling back to the brand hero photo for missing artwork. */
export function getImage(key: string | undefined | null, opts: { width?: number } = {}): string {
  return resolveImage(key, opts) ?? heroWedding;
}

export { heroWedding, heroCorporate };
