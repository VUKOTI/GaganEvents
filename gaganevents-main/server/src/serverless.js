/**
 * The API as a single Vercel Function (see /api/index.js and vercel.json).
 *
 * Differences from the long-running server (src/index.js):
 *  - one MongoDB connection is opened per warm instance and reused;
 *  - live updates are recorded in MongoDB and read by polling /api/updates
 *    (Vercel can't keep Socket.IO connections open);
 *  - the Cloudinary clean-up runs from Vercel Cron instead of a timer.
 */
import { config } from "./config.js";
import { createApp } from "./app.js";
import { connectDatabase } from "./db.js";
import { runMigrations } from "./migrations.js";
import { createChangeFeedNotify } from "./changeFeed.js";
import { createCloudinaryStorage, createMediaService } from "./services/media.js";

const media = createMediaService({ storage: config.cloudinary ? createCloudinaryStorage(config.cloudinary) : null });

const app = createApp({
  corsOrigins: config.corsOrigins,
  ratingRateLimit: config.ratingRateLimit,
  trustProxy: config.trustProxy,
  auth: config.auth,
  notify: createChangeFeedNotify(),
  media,
  cronSecret: config.cronSecret,
});

let ready = null;
function init() {
  ready ??= (async () => {
    await connectDatabase(config.mongoUri, { maxPoolSize: 5 });
    await runMigrations();
  })().catch((err) => {
    ready = null; // let the next request try again
    throw err;
  });
  return ready;
}

export default async function handler(req, res) {
  try {
    await init();
  } catch (err) {
    console.error("[api] Database connection failed:", err?.message ?? err);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        error: { status: 503, code: "DATABASE_UNAVAILABLE", message: "The database is temporarily unavailable. Please try again shortly." },
      }),
    );
    return;
  }
  return app(req, res);
}
