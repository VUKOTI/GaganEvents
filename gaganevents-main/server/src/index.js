import http from "node:http";
import { config } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { runMigrations } from "./migrations.js";
import { createApp } from "./app.js";
import { createRealtime } from "./realtime.js";
import { createCloudinaryStorage, createMediaService } from "./services/media.js";

const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000;

async function main() {
  await connectDatabase(config.mongoUri);
  await runMigrations();

  // The app needs the broadcaster and the broadcaster needs the HTTP server,
  // so wire the callback through a late-bound reference.
  let realtime;
  const media = createMediaService({ storage: config.cloudinary ? createCloudinaryStorage(config.cloudinary) : null });
  const app = createApp({
    media,
    cronSecret: config.cronSecret,
    siteUrl: config.siteUrl,
    corsOrigins: config.corsOrigins,
    ratingRateLimit: config.ratingRateLimit,
    trustProxy: config.trustProxy,
    auth: config.auth,
    notify: {
      ratingUpdated: (payload) => realtime?.emitRatingUpdate(payload),
      ratingSubmitted: (payload) => realtime?.emitRatingSubmitted(payload),
      contentUpdated: (payload) => realtime?.emitContentUpdate(payload),
    },
  });

  const server = http.createServer(app);
  realtime = createRealtime(server, { corsOrigins: config.corsOrigins });

  server.listen(config.port, () => {
    console.info(`[api] Listening on http://localhost:${config.port} (${config.env})`);
    console.info(`[api] Allowed origins: ${config.corsOrigins.join(", ") || "(none)"}`);
    console.info(
      media.enabled
        ? `[api] Image uploads: Cloudinary "${config.cloudinary.cloudName}", folder "${config.cloudinary.folder || "(root)"}"`
        : "[api] Image uploads: off (set the CLOUDINARY_* variables in .env to enable)",
    );
    if (config.isProduction && !config.auth.secureCookies) {
      console.warn("[api] COOKIE_SECURE is off in production: admin session cookies will be sent over plain HTTP.");
    }
  });

  // Remove uploads that ended up unused (e.g. uploaded, then the form was discarded).
  if (media.enabled) {
    const sweep = () =>
      media
        .sweepOrphans()
        .then((n) => n && console.info(`[media] Removed ${n} unused image(s) from Cloudinary`))
        .catch((err) => console.error("[media] Sweep failed:", err.message));
    setTimeout(sweep, 60_000).unref();
    setInterval(sweep, SWEEP_INTERVAL_MS).unref();
  }

  const shutdown = (signal) => {
    console.info(`[api] ${signal} received, shutting down…`);
    realtime.io.close();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("[api] Failed to start:", err.message);
  if (/ECONNREFUSED|Server selection timed out/i.test(err.message)) {
    console.error("[api] Is MongoDB running, and is MONGODB_URI in server/.env correct?");
  }
  process.exit(1);
});
