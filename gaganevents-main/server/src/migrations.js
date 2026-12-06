import { Category } from "./models/Category.js";
import { Event } from "./models/Event.js";
import { Rating } from "./models/Rating.js";
import { Media } from "./models/Media.js";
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
 *  - media: drop the first version's unique indexes, which didn't allow
 *    pending uploads (no url yet), and mark those uploads as ready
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

  const indexes = await Media.collection.indexes().catch(() => []);
  for (const name of ["publicId_1", "url_1"]) {
    if (indexes.some((i) => i.name === name)) await Media.collection.dropIndex(name);
  }
  const legacy = await Media.updateMany({ status: { $exists: false } }, [{ $set: { status: "ready", token: { $toString: "$_id" } } }]);
  if (legacy.modifiedCount) console.info(`[migrate] Upgraded ${legacy.modifiedCount} uploaded images`);
}
