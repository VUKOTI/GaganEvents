/**
 * Writes SAMPLE events and testimonials to MongoDB for local development.
 *
 *   npm run seed                    upsert sample events (by slug) + testimonials
 *   npm run seed -- --reset         wipe events, categories, testimonials AND ratings first
 *                                   (admin accounts and homepage content are kept)
 *   npm run seed -- --with-ratings  also add clearly-labelled sample ratings
 *   npm run seed -- --force         allow running when NODE_ENV=production
 *
 * The sample copy and testimonials are placeholders for development and
 * demos. Replace them with the business's real events and genuine client
 * testimonials before going live.
 */
import { readFile } from "node:fs/promises";
import { config } from "../src/config.js";
import { connectDatabase, disconnectDatabase } from "../src/db.js";
import { Event } from "../src/models/Event.js";
import { Rating } from "../src/models/Rating.js";
import { Testimonial } from "../src/models/Testimonial.js";
import { Category } from "../src/models/Category.js";
import { runMigrations } from "../src/migrations.js";
import { recalculateEventRating } from "../src/services/ratings.js";

const args = new Set(process.argv.slice(2));
const RESET = args.has("--reset");
const WITH_RATINGS = args.has("--with-ratings");
const FORCE = args.has("--force");

const readJson = async (name) => JSON.parse(await readFile(new URL(`./data/${name}`, import.meta.url), "utf8"));

async function seed() {
  if (config.isProduction && !FORCE) {
    throw new Error("Refusing to seed sample data while NODE_ENV=production. Pass --force if you really mean it.");
  }

  await connectDatabase(config.mongoUri);

  if (RESET) {
    const [e, t, r] = await Promise.all([
      Event.deleteMany({}),
      Testimonial.deleteMany({}),
      Rating.deleteMany({}),
      Category.deleteMany({}),
    ]);
    console.info(`[seed] Reset: removed ${e.deletedCount} events, ${t.deletedCount} testimonials, ${r.deletedCount} ratings`);
  }

  const categories = await readJson("categories.json");
  for (const c of categories) {
    await Category.updateOne({ slug: c.slug }, { $setOnInsert: { slug: c.slug }, $set: { name: c.name, description: c.description, sortOrder: c.sortOrder } }, { upsert: true });
  }
  console.info(`[seed] Categories: ${categories.length} ensured`);

  const events = await readJson("events.json");
  let created = 0;
  for (const data of events) {
    // Upsert by slug and leave cached rating fields alone so real ratings survive re-seeding.
    const res = await Event.updateOne({ slug: data.slug }, { $set: data }, { upsert: true, runValidators: true });
    if (res.upsertedCount) created += 1;
  }
  console.info(`[seed] Events: ${created} created, ${events.length - created} updated`);

  const idsBySlug = new Map((await Event.find({}, "_id slug").lean()).map((e) => [e.slug, e._id]));

  const testimonials = await readJson("testimonials.json");
  let tCreated = 0;
  for (const { eventSlug, ...data } of testimonials) {
    const event = eventSlug ? idsBySlug.get(eventSlug) ?? null : null;
    const res = await Testimonial.updateOne(
      { name: data.name, event },
      { $set: { ...data, event } },
      { upsert: true, runValidators: true },
    );
    if (res.upsertedCount) tCreated += 1;
  }
  console.info(`[seed] Testimonials: ${tCreated} created, ${testimonials.length - tCreated} updated`);

  if (WITH_RATINGS) {
    // Deterministic sample ratings. Their clientIds start with "sample-" so
    // they are easy to find and delete: db.ratings.deleteMany({ clientId: /^sample-/ })
    const pattern = [5, 4, 5, 3, 5, 4, 4, 5];
    let i = 0;
    for (const [slug, eventId] of idsBySlug) {
      const n = 3 + (i % 5);
      for (let k = 0; k < n; k += 1) {
        await Rating.updateOne(
          { event: eventId, clientId: `sample-${slug.slice(0, 40)}-${k}` },
          { $set: { score: pattern[(i + k) % pattern.length], comment: "" } },
          { upsert: true },
        );
      }
      i += 1;
    }
    console.info("[seed] Sample ratings written (clientId prefix: sample-)");
  }

  // Backfill rating status, missing categories and the homepage document.
  await runMigrations();

  // Keep cached averages consistent with the ratings collection.
  for (const eventId of idsBySlug.values()) await recalculateEventRating(eventId, { force: true });
  console.info("[seed] Rating summaries recalculated. Done.");
}

seed()
  .catch((err) => {
    console.error("[seed] Failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
