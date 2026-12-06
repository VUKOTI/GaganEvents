import { timingSafeEqual } from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { errorHandler, HttpError, notFoundHandler } from "./errors.js";
import { isDatabaseReady } from "./db.js";
import { createCategoriesRouter, createEventsRouter } from "./routes/events.js";
import { createTestimonialsRouter } from "./routes/testimonials.js";
import { createSiteRouter } from "./routes/site.js";
import { createSitemapHandler } from "./routes/sitemap.js";
import { createAdminRouter } from "./routes/admin/index.js";
import { createSessionManager } from "./auth/session.js";
import { createMediaService } from "./services/media.js";
import { MongoRateLimitStore } from "./rateLimitStore.js";
import { readChanges } from "./changeFeed.js";

const noop = () => {};

function safeEqual(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Build the Express application. Dependencies are injected so the app can be
 * exercised in tests without opening sockets or reading process.env.
 *
 * `notify` receives real-time notifications: ratingUpdated, ratingSubmitted
 * and contentUpdated (wired to Socket.IO in index.js).
 */
export function createApp({
  corsOrigins = [],
  ratingRateLimit = { max: 20, windowMs: 15 * 60 * 1000 },
  trustProxy = 0,
  auth = { sessionTtlMs: 12 * 60 * 60 * 1000, secureCookies: false, loginRateLimitMax: 10 },
  notify: notifyIn = {},
  onRatingUpdated,
  isDbReady = isDatabaseReady,
  media = createMediaService(),
  cronSecret = "",
  siteUrl = "",
} = {}) {
  const notify = {
    ratingUpdated: notifyIn.ratingUpdated ?? onRatingUpdated ?? noop,
    ratingSubmitted: notifyIn.ratingSubmitted ?? noop,
    contentUpdated: notifyIn.contentUpdated ?? noop,
  };

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token"],
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  // Events sitemap. Vercel rewrites /sitemap-events.xml to this function with
  // the original path, so the route answers on both paths.
  const sitemap = createSitemapHandler({ siteUrl });
  app.get("/sitemap-events.xml", sitemap);

  app.get("/api/health", (_req, res) => {
    const database = isDbReady() ? "connected" : "disconnected";
    res.status(database === "connected" ? 200 : 503).json({ status: database === "connected" ? "ok" : "degraded", database });
  });

  // Fail fast with a clear message instead of letting queries hang.
  app.use("/api", (_req, _res, next) => {
    if (!isDbReady()) {
      return next(
        new HttpError(503, "DATABASE_UNAVAILABLE", "The database is temporarily unavailable. Please try again shortly."),
      );
    }
    next();
  });

  const ratingLimiter = rateLimit({
    windowMs: ratingRateLimit.windowMs,
    limit: ratingRateLimit.max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: new MongoRateLimitStore({ prefix: "rating" }),
    handler: (_req, res, _next, options) => {
      res.status(options.statusCode).json({
        error: {
          status: options.statusCode,
          code: "RATE_LIMITED",
          message: "Too many ratings submitted from this network. Please wait a few minutes and try again.",
        },
      });
    },
  });

  const sessions = createSessionManager(auth);

  app.use("/api/events", createEventsRouter({ ratingLimiter, notify }));
  app.use("/api/categories", createCategoriesRouter());
  app.use("/api/testimonials", createTestimonialsRouter());
  app.use("/api/site", createSiteRouter());
  app.get("/api/sitemap-events.xml", sitemap);

  // Polling alternative to Socket.IO (used where live connections aren't
  // available, e.g. on Vercel): changes since the previous poll's `now`.
  app.get("/api/updates", async (req, res) => {
    const raw = typeof req.query.since === "string" ? req.query.since : "";
    const since = raw ? new Date(raw) : null;
    const result = await readChanges(since && !Number.isNaN(since.getTime()) ? since : null);
    res.set("Cache-Control", "no-store");
    res.json({ data: result });
  });

  // Scheduled clean-up of unused Cloudinary uploads (Vercel Cron calls this
  // with "Authorization: Bearer <CRON_SECRET>"). Disabled without a secret.
  app.get("/api/cron/media-sweep", async (req, res) => {
    const auth = String(req.get("authorization") ?? "");
    if (!cronSecret || !safeEqual(auth, `Bearer ${cronSecret}`)) throw new HttpError(401, "UNAUTHENTICATED", "Not allowed.");
    const removed = await media.sweepOrphans();
    res.set("Cache-Control", "no-store");
    res.json({ data: { removed } });
  });
  app.use("/api/admin", createAdminRouter({ sessions, notify, media, loginRateLimitMax: auth.loginRateLimitMax }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
