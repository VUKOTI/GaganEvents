import { ChangeEvent, CHANGE_RETENTION_MS } from "./models/ChangeEvent.js";

export const CHANGE_NAMES = { ratingUpdated: "rating:updated", ratingSubmitted: "rating:submitted", contentUpdated: "content:updated" };

/**
 * Notifiers that record each change in MongoDB for /api/updates. Routes
 * await them, so the record is written before the response is sent (a
 * Vercel function may be frozen right after responding). Failures are
 * logged, never surfaced: a missed live update must not fail a save.
 */
export function createChangeFeedNotify(next = {}) {
  const record = (key) => async (payload) => {
    next[key]?.(payload);
    try {
      await ChangeEvent.create({ name: CHANGE_NAMES[key], payload });
    } catch (err) {
      console.error("[updates] Couldn't record change:", err?.message ?? err);
    }
  };
  return {
    ratingUpdated: record("ratingUpdated"),
    ratingSubmitted: record("ratingSubmitted"),
    contentUpdated: record("contentUpdated"),
  };
}

const MAX_EVENTS = 200;
/** Overlap between polls so events written by another instance with a slightly behind clock aren't missed. */
const OVERLAP_MS = 3000;

/**
 * Changes since `since` (the `now` returned by the previous poll). When the
 * client is too far behind, `reset` tells it to refetch everything.
 */
export async function readChanges(since) {
  const now = new Date();
  if (!since || now - since > CHANGE_RETENTION_MS - 60_000) return { now, reset: true, events: [] };
  const events = await ChangeEvent.find({ at: { $gt: new Date(since.getTime() - OVERLAP_MS) } })
    .sort({ at: 1, _id: 1 })
    .limit(MAX_EVENTS + 1)
    .lean();
  if (events.length > MAX_EVENTS) return { now, reset: true, events: [] };
  return { now, reset: false, events: events.map((e) => ({ id: String(e._id), name: e.name, payload: e.payload, at: e.at })) };
}
