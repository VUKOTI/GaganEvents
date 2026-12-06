import heroWedding from "@/assets/hero-wedding.jpg";
import heroCorporate from "@/assets/hero-corporate.jpg";
import templeTheme from "@/assets/TempleTheme.jpg";
import themeRajasthani from "@/assets/theme-rajasthani.jpg";
import themeGarden from "@/assets/theme-garden.jpg";
import themeBeach from "@/assets/theme-beach.jpg";
import themeModern from "@/assets/theme-modern.jpg";
import themeSangeet from "@/assets/theme-sangeet.jpg";
import themeVintage from "@/assets/theme-vintage.jpg";
import themeForest from "@/assets/theme-forest.jpg";
import themeTechLaunch from "@/assets/theme-tech-launch.jpg";
import themeAwards from "@/assets/theme-awards.jpg";
import themeRooftop from "@/assets/theme-rooftop.jpg";
import featureMandap from "@/assets/feature-mandap.jpg";
import featureTable from "@/assets/feature-table.jpg";
import featureFlorals from "@/assets/feature-florals.jpg";
import featureLighting from "@/assets/feature-lighting.jpg";
import featureEntrance from "@/assets/feature-entrance.jpg";
import featureCatering from "@/assets/feature-catering.jpg";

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
