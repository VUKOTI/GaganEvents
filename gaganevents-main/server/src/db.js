import mongoose from "mongoose";

mongoose.set("strictQuery", true);

let listenersAttached = false;

/**
 * Connect once per process. On Vercel every warm function instance reuses
 * this connection between requests; `maxPoolSize` stays small there because
 * many instances may be connected at the same time (Atlas M0 allows 500).
 */
export async function connectDatabase(uri, { maxPoolSize = 20 } = {}) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
    mongoose.connection.on("reconnected", () => console.info("[db] MongoDB reconnected"));
    mongoose.connection.on("error", (err) => console.error("[db] MongoDB error:", err.message));
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize });
  // Wait until every model's indexes exist (e.g. unique slugs, one rating per
  // visitor per event). This only creates missing indexes and never drops any.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  console.info(`[db] Connected to MongoDB database "${mongoose.connection.name}"`);
  return mongoose.connection;
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
