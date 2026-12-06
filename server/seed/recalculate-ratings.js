/**
 * Recompute every event's cached average rating and rating count from the
 * ratings collection. Safe to run at any time, e.g. after deleting ratings
 * by hand in the database.
 *
 *   npm run ratings:recalculate
 */
import { config } from "../src/config.js";
import { connectDatabase, disconnectDatabase } from "../src/db.js";
import { Event } from "../src/models/Event.js";
import { recalculateEventRating } from "../src/services/ratings.js";

async function run() {
  await connectDatabase(config.mongoUri);
  const events = await Event.find({}, "_id slug").lean();
  for (const event of events) {
    const summary = await recalculateEventRating(event._id, { force: true });
    console.info(`${event.slug}: ${summary.average} (${summary.count} ratings)`);
  }
  console.info(`Recalculated ${events.length} events.`);
}

run()
  .catch((err) => {
    console.error("Failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
