import mongoose from "mongoose";

/**
 * Request counters for rate limiting, shared by every server instance (on
 * Vercel each function instance has its own memory, so in-memory counters
 * would not limit anything). Expired windows are removed by a TTL index.
 */
const rateLimitSchema = new mongoose.Schema(
  {
    _id: { type: String },
    hits: { type: Number, default: 0 },
    resetAt: { type: Date, required: true },
  },
  { versionKey: false },
);

rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimit = mongoose.models.RateLimit || mongoose.model("RateLimit", rateLimitSchema);
