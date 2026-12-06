/**
 * The API as a single Vercel Function (see /api/index.js and vercel.json).
 *
 * Differences from the long-running server (src/index.js):
 *  - one MongoDB connection is opened per warm instance and reused;
 *  - live updates are recorded in MongoDB and read by polling /api/updates
 *    (Vercel can't keep Socket.IO connections open);
 *  - the Cloudinary clean-up runs from Vercel Cron instead of a timer.
 *
 * Everything is loaded lazily inside the handler: if an environment variable
 * is missing or invalid, the configuration module throws while loading. Doing
 * that at import time would crash the function (FUNCTION_INVOCATION_FAILED)
 * with no useful response, so instead we answer with a JSON error that names
 * the problem, and the admin panel / logs show what to fix.
 */

let appPromise = null;
function loadApp() {
  appPromise ??= (async () => {
    const { config } = await import("./config.js");
    const { createApp } = await import("./app.js");
    const { createChangeFeedNotify } = await import("./changeFeed.js");
    const { createCloudinaryStorage, createMediaService } = await import("./services/media.js");

    const media = createMediaService({ storage: config.cloudinary ? createCloudinaryStorage(config.cloudinary) : null });
    const app = createApp({
      corsOrigins: config.corsOrigins,
      ratingRateLimit: config.ratingRateLimit,
      trustProxy: config.trustProxy,
      auth: config.auth,
      notify: createChangeFeedNotify(),
      media,
      cronSecret: config.cronSecret,
      siteUrl: config.siteUrl,
    });
    return { app, config };
  })().catch((err) => {
    appPromise = null; // a redeploy with fixed variables starts fresh anyway, but allow retries
    throw err;
  });
  return appPromise;
}

let dbReady = null;
function connect(config) {
  dbReady ??= (async () => {
    const { connectDatabase } = await import("./db.js");
    const { runMigrations } = await import("./migrations.js");
    await connectDatabase(config.mongoUri, { maxPoolSize: 5 });
    await runMigrations();
  })().catch((err) => {
    dbReady = null; // let the next request try again
    throw err;
  });
  return dbReady;
}

function sendError(res, status, code, message) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify({ error: { status, code, message } }));
}

export default async function handler(req, res) {
  let loaded;
  try {
    loaded = await loadApp();
  } catch (err) {
    console.error("[api] Configuration error:", err?.message ?? err);
    // Config messages name variables, never their secret values.
    const message = err?.name === "ConfigError" ? err.message : "The API failed to start. Check the function logs on Vercel.";
    sendError(res, 500, "SERVER_MISCONFIGURED", message);
    return;
  }

  try {
    await connect(loaded.config);
  } catch (err) {
    console.error("[api] Database connection failed:", err?.message ?? err);
    sendError(res, 503, "DATABASE_UNAVAILABLE", "The database is temporarily unavailable. Please try again shortly.");
    return;
  }
  return loaded.app(req, res);
}
