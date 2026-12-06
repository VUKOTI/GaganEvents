import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z
    .string({ required_error: "MONGODB_URI is required (see server/.env.example)" })
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, "MONGODB_URI must start with mongodb:// or mongodb+srv://"),
  CORS_ORIGIN: z.string().default("http://localhost:8080"),
  RATING_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  RATING_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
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
});

function loadConfig(env = process.env) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    console.error(`Invalid environment configuration:\n${problems}`);
    process.exit(1);
  }
  const cfg = parsed.data;
  if (cfg.NODE_ENV === "production") {
    const origins = cfg.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean);
    const bad = origins.filter((o) => !/^https:\/\/[^/\s]+$/i.test(o) || /localhost|127\.0\.0\.1/i.test(o));
    if (!env.CORS_ORIGIN || !origins.length || bad.length) {
      console.error(
        "Invalid environment configuration:\n  - CORS_ORIGIN must list your website's https:// addresses in production, " +
          `e.g. https://gaganevents.com,https://www.gaganevents.com (no trailing slash).${bad.length ? ` Problem: ${bad.join(", ")}` : ""}`,
      );
      process.exit(1);
    }
  }
  return {
    env: cfg.NODE_ENV,
    isProduction: cfg.NODE_ENV === "production",
    port: cfg.PORT,
    mongoUri: cfg.MONGODB_URI,
    corsOrigins: cfg.CORS_ORIGIN.split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    ratingRateLimit: {
      max: cfg.RATING_RATE_LIMIT_MAX,
      windowMs: cfg.RATING_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    },
    trustProxy: cfg.TRUST_PROXY,
    auth: {
      sessionTtlMs: cfg.SESSION_TTL_HOURS * 60 * 60 * 1000,
      // "auto": Secure cookies in production (HTTPS), plain cookies on localhost.
      secureCookies: cfg.COOKIE_SECURE === "auto" ? cfg.NODE_ENV === "production" : cfg.COOKIE_SECURE === "true",
      loginRateLimitMax: cfg.LOGIN_RATE_LIMIT_MAX,
    },
    cloudinary: cloudinaryConfig(cfg),
  };
}

/** Media uploads are enabled only when all three Cloudinary credentials are set. */
function cloudinaryConfig(cfg) {
  const values = [cfg.CLOUDINARY_CLOUD_NAME, cfg.CLOUDINARY_API_KEY, cfg.CLOUDINARY_API_SECRET];
  if (values.every((v) => !v)) return null;
  if (values.some((v) => !v)) {
    console.error(
      "Invalid environment configuration:\n  - Set all of CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (or none to disable uploads).",
    );
    process.exit(1);
  }
  return {
    cloudName: cfg.CLOUDINARY_CLOUD_NAME,
    apiKey: cfg.CLOUDINARY_API_KEY,
    apiSecret: cfg.CLOUDINARY_API_SECRET,
    folder: cfg.CLOUDINARY_FOLDER.replace(/^\/+|\/+$/g, ""),
  };
}

export const config = loadConfig();
