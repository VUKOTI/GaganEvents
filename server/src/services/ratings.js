import { Event } from "../models/Event.js";
import { Rating } from "../models/Rating.js";

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Compute rating statistics for one event directly from the ratings
 * collection (the source of truth). Only approved ratings count.
 */
export async function computeRatingStats(eventId) {
  const groups = await Rating.aggregate([
    { $match: { event: eventId, status: "approved" } },
    { $group: { _id: "$score", count: { $sum: 1 } } },
  ]);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let count = 0;
  let total = 0;
  for (const g of groups) {
    distribution[g._id] = g.count;
    count += g.count;
    total += g._id * g.count;
  }
  return { average: count ? round2(total / count) : 0, count, distribution };
}

/**
 * Recompute an event's stats from stored ratings and cache them on the event
 * document (used for listing, sorting and filtering).
 *
 * Concurrent writes can finish their aggregations out of order. Each
 * recalculation records when it *started* (always after the write that
 * triggered it) and only overwrites stats from an earlier start. The run that
 * started last has seen every write made before it, and any later write
 * triggers its own later run, so the cache converges to the stored truth.
 * When our result is superseded we aggregate once more so the caller (and the
 * real-time broadcast) always receives current numbers.
 *
 * Pass `{ force: true }` from maintenance scripts to skip the guard.
 */
export async function recalculateEventRating(eventId, { force = false } = {}, attempt = 0) {
  const startedAt = new Date();
  const stats = await computeRatingStats(eventId);

  const filter = force
    ? { _id: eventId }
    : { _id: eventId, $or: [{ ratingStatsAt: null }, { ratingStatsAt: { $lte: startedAt } }] };
  const result = await Event.updateOne(filter, {
    $set: { ratingAverage: stats.average, ratingCount: stats.count, ratingStatsAt: startedAt },
  });

  if (result.matchedCount === 0 && !force && attempt < 2) {
    return recalculateEventRating(eventId, {}, attempt + 1);
  }
  return stats;
}

export function toPublicSummary({ average, count, distribution }) {
  return { average, count, distribution };
}

/**
 * Create or update the visitor's rating for an event.
 *
 * Hidden ratings stay hidden (resubmitting can't undo moderation); otherwise
 * the rating is "pending" while moderation is on, else "approved".
 */
export async function upsertRating({ eventId, clientId, score, comment, moderation = false }) {
  const run = async () => {
    const existing = await Rating.findOne({ event: eventId, clientId }, "status").lean();
    const status = existing?.status === "hidden" ? "hidden" : moderation ? "pending" : "approved";
    return Rating.findOneAndUpdate(
      { event: eventId, clientId },
      { $set: { score, comment, status } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true, includeResultMetadata: true },
    );
  };

  let res;
  try {
    res = await run();
  } catch (err) {
    // Two simultaneous first-time submissions from the same visitor can race
    // on the unique index; the second one simply becomes an update.
    if (err?.code !== 11000) throw err;
    res = await run();
  }
  return { created: !res.lastErrorObject?.updatedExisting, rating: res.value };
}

/** Recalculate several events (e.g. after bulk moderation) and return their summaries. */
export async function recalculateMany(eventIds) {
  const unique = [...new Set(eventIds.map(String))];
  const out = [];
  for (const id of unique) {
    const event = await Event.findById(id, "_id slug").lean();
    if (!event) continue;
    out.push({ eventId: String(event._id), slug: event.slug, rating: toPublicSummary(await recalculateEventRating(event._id)) });
  }
  return out;
}
