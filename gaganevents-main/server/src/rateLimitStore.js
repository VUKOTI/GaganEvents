import { RateLimit } from "./models/RateLimit.js";

/**
 * express-rate-limit store backed by MongoDB, so limits hold across all
 * server instances (Vercel functions, multiple processes).
 */
export class MongoRateLimitStore {
  localKeys = false;

  constructor({ prefix }) {
    this.prefix = prefix;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  key(key) {
    return `${this.prefix}:${key}`;
  }

  async increment(key, attempt = 0) {
    const id = this.key(key);
    const now = new Date();
    // Still inside the current window: count the hit.
    const current = await RateLimit.findOneAndUpdate({ _id: id, resetAt: { $gt: now } }, { $inc: { hits: 1 } }, { new: true }).lean();
    if (current) return { totalHits: current.hits, resetTime: current.resetAt };
    // No window, or it expired: start a new one.
    try {
      const fresh = await RateLimit.findOneAndUpdate(
        { _id: id, resetAt: { $lte: now } },
        { $set: { hits: 1, resetAt: new Date(now.getTime() + this.windowMs) } },
        { upsert: true, new: true },
      ).lean();
      return { totalHits: fresh.hits, resetTime: fresh.resetAt };
    } catch (err) {
      // Another request created the window at the same moment: count against it.
      if (err?.code === 11000 && attempt < 3) return this.increment(key, attempt + 1);
      throw err;
    }
  }

  async decrement(key) {
    await RateLimit.updateOne({ _id: this.key(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    await RateLimit.deleteOne({ _id: this.key(key) });
  }
}
