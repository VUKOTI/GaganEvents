import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { errorHandler, HttpError, notFoundHandler } from "./errors.js";
import { isDatabaseReady } from "./db.js";
import { createCategoriesRouter, createEventsRouter } from "./routes/events.js";
import { createTestimonialsRouter } from "./routes/testimonials.js";
import { createSiteRouter } from "./routes/site.js";
import { createAdminRouter } from "./routes/admin/index.js";
import { createSessionManager } from "./auth/session.js";
import { createMediaService } from "./services/media.js";

const noop = () => {};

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
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-File-Name"],
    }),
  );
  app.use(express.json({ limit: "100kb" }));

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
  app.use("/api/admin", createAdminRouter({ sessions, notify, media, loginRateLimitMax: auth.loginRateLimitMax }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
