import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

// Local development reads server/.env wherever the process was started from.
// On Vercel there is no .env file: values come from the project settings.
dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });

/** True when running as a Vercel Function (Vercel sets VERCEL=1). */
export const isServerless = Boolean(process.env.VERCEL);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z
    .string({ required_error: "MONGODB_URI is required (see server/.env.example)" })
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, "MONGODB_URI must start with mongodb:// or mongodb+srv://"),
  CORS_ORIGIN: z.string().optional(),
  RATING_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  RATING_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
  TRUST_PROXY: z.coerce.number().int().min(0).optional(),
  SESSION_TTL_HOURS: z.coerce.number().min(1).max(24 * 30).default(12),
  COOKIE_SECURE: z.enum(["auto", "true", "false"]).default("auto"),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  CLOUDINARY_CLOUD_NAME: z.string().trim().default(""),
  CLOUDINARY_API_KEY: z.string().trim().default(""),
  CLOUDINARY_API_SECRET: z.string().trim().default(""),
  CLOUDINARY_FOLDER: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_\-/]*$/, "CLOUDINARY_FOLDER may only contain letters, numbers, _, - and /")
    .default("gagan-events"),
  CRON_SECRET: z.string().trim().default(""),
  // Public website address for sitemap links, e.g. https://www.gaganevents.com
  SITE_URL: z.string().trim().default(""),
  VERCEL_PROJECT_PRODUCTION_URL: z.string().trim().default(""),
});

class ConfigError extends Error {
  name = "ConfigError";
}

/** Stop with a readable message: exit locally, throw (logged by Vercel) in a function. */
function fail(problems) {
  const message = `Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`;
  if (isServerless) throw new ConfigError(message);
  console.error(message);
  process.exit(1);
}

function loadConfig(env = process.env) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) fail(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`));
  const cfg = parsed.data;
  const production = cfg.NODE_ENV === "production";

  // Browser origins allowed to call the API from *another* domain. The site
  // itself (same domain, e.g. on Vercel) needs no entry. Development defaults
  // to the Vite dev server.
  const corsOrigins = (cfg.CORS_ORIGIN ?? (production ? "" : "http://localhost:8080,http://127.0.0.1:8080"))
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, "")) // "https://site.com/" -> "https://site.com"
    .filter(Boolean);
  if (production) {
    const bad = corsOrigins.filter((o) => !/^https:\/\/[^/\s]+$/i.test(o) || /localhost|127\.0\.0\.1/i.test(o));
    if (bad.length) fail([`CORS_ORIGIN entries must be https:// addresses without a trailing slash in production. Problem: ${bad.join(", ")}`]);
  }

  return {
    env: cfg.NODE_ENV,
    isProduction: production,
    serverless: isServerless,
    port: cfg.PORT,
    mongoUri: cfg.MONGODB_URI,
    corsOrigins,
    ratingRateLimit: {
      max: cfg.RATING_RATE_LIMIT_MAX,
      windowMs: cfg.RATING_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    },
    // Vercel puts one proxy (its edge network) in front of every function.
    trustProxy: cfg.TRUST_PROXY ?? (isServerless ? 1 : 0),
    auth: {
      sessionTtlMs: cfg.SESSION_TTL_HOURS * 60 * 60 * 1000,
      // "auto": Secure cookies in production (HTTPS), plain cookies on localhost.
      secureCookies: cfg.COOKIE_SECURE === "auto" ? production : cfg.COOKIE_SECURE === "true",
      loginRateLimitMax: cfg.LOGIN_RATE_LIMIT_MAX,
    },
    cloudinary: cloudinaryConfig(cfg),
    cronSecret: cfg.CRON_SECRET,
    siteUrl: siteUrlFrom(cfg.SITE_URL || cfg.VERCEL_PROJECT_PRODUCTION_URL),
  };
}

/** "gagan-events.vercel.app" or "https://site.com/" -> "https://site.com"; empty when unset. */
function siteUrlFrom(value) {
  if (!value) return "";
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return url.replace(/\/+$/, "");
}

/** Media uploads are enabled only when all three Cloudinary credentials are set. */
function cloudinaryConfig(cfg) {
  const values = [cfg.CLOUDINARY_CLOUD_NAME, cfg.CLOUDINARY_API_KEY, cfg.CLOUDINARY_API_SECRET];
  if (values.every((v) => !v)) return null;
  if (values.some((v) => !v)) {
    fail(["Set all of CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (or none to disable uploads)."]);
  }
  return {
    cloudName: cfg.CLOUDINARY_CLOUD_NAME,
    apiKey: cfg.CLOUDINARY_API_KEY,
    apiSecret: cfg.CLOUDINARY_API_SECRET,
    folder: cfg.CLOUDINARY_FOLDER.replace(/^\/+|\/+$/g, ""),
  };
}

export const config = loadConfig();
