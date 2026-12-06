import mongoose from "mongoose";

mongoose.set("strictQuery", true);

export async function connectDatabase(uri) {
  mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => console.info("[db] MongoDB reconnected"));
  mongoose.connection.on("error", (err) => console.error("[db] MongoDB error:", err.message));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Make sure unique indexes (slug, one rating per client per event) exist.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
  console.info(`[db] Connected to MongoDB database "${mongoose.connection.name}"`);
  return mongoose.connection;
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
