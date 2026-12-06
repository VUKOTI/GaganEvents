import { Category } from "./models/Category.js";
import { Event } from "./models/Event.js";
import { Rating } from "./models/Rating.js";
import { ensureHomepage } from "./siteContent.js";

const titleCase = (slug) =>
  slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/**
 * Idempotent data upgrades, run on every start:
 *  - ratings created before moderation existed count as approved
 *  - every category used by an event has a Category document
 *  - the editable homepage document exists (initialised with the current copy)
 */
export async function runMigrations() {
  const ratings = await Rating.updateMany({ status: { $exists: false } }, { $set: { status: "approved" } });
  if (ratings.modifiedCount) console.info(`[migrate] Marked ${ratings.modifiedCount} existing ratings as approved`);

  const used = await Event.distinct("category");
  const existing = new Set(await Category.distinct("slug"));
  const missing = used.filter((slug) => slug && !existing.has(slug));
  for (const [i, slug] of missing.entries()) {
    await Category.updateOne({ slug }, { $setOnInsert: { slug, name: titleCase(slug), sortOrder: i } }, { upsert: true });
  }
  if (missing.length) console.info(`[migrate] Created categories: ${missing.join(", ")}`);

  await ensureHomepage();
}
