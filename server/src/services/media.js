import { v2 as cloudinary } from "cloudinary";
import { Media } from "../models/Media.js";
import { Event } from "../models/Event.js";
import { Category } from "../models/Category.js";
import { SiteContent } from "../models/SiteContent.js";
import { HttpError } from "../errors.js";

/** Cloudinary's free-plan limit for a single image, and the most we accept. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Uploads older than this that nothing uses (e.g. a form that was never saved) are removed. */
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));

/** Identify the image type from its first bytes; the Content-Type header is not trusted. */
export function sniffImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(buf, ascii("GIF87a")) || startsWith(buf, ascii("GIF89a"))) return "gif";
  if (startsWith(buf, ascii("RIFF")) && startsWith(buf, ascii("WEBP"), 8)) return "webp";
  if (startsWith(buf, ascii("ftyp"), 4) && (startsWith(buf, ascii("avif"), 8) || startsWith(buf, ascii("avis"), 8))) return "avif";
  return null;
}

/** Every image reference a piece of content can hold. Keep in sync with the schemas. */
export function eventImages(event) {
  if (!event) return [];
  return [event.heroImage, ...(event.featureSections ?? []).map((s) => s?.image), ...(event.gallery ?? [])].filter(Boolean);
}

/** All string values in a JSON-like value (homepage content is free-form). */
export function stringsIn(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => stringsIn(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => stringsIn(v, out));
  return out;
}

/** Real Cloudinary storage. Tests inject a fake with the same two methods. */
export function createCloudinaryStorage({ cloudName, apiKey, apiSecret, folder }) {
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return {
    upload: (buffer) =>
      new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: folder || undefined,
            resource_type: "image",
            unique_filename: true,
            overwrite: false,
            timeout: 120_000,
            // Stored originals are capped at 3000px and recompressed, so the
            // site never serves the multi-megabyte camera original.
            transformation: [{ width: 3000, height: 3000, crop: "limit", quality: "auto:good" }],
          },
          (err, result) => (err ? reject(err) : resolve(result)),
        );
        stream.end(buffer);
      }),
    destroy: async (publicId) => {
      const res = await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true, timeout: 20_000 });
      // "not found" means it is already gone, which is the outcome we want.
      if (res?.result !== "ok" && res?.result !== "not found") throw new Error(`Cloudinary destroy returned "${res?.result}"`);
    },
  };
}

export function serializeMedia(doc, usage) {
  return {
    id: String(doc._id),
    url: doc.url,
    filename: doc.filename ?? "",
    format: doc.format ?? "",
    bytes: doc.bytes ?? 0,
    width: doc.width ?? 0,
    height: doc.height ?? 0,
    createdAt: doc.createdAt,
    ...(usage ? { usedBy: usage } : {}),
  };
}

/**
 * Uploads, reference tracking and clean-up. `storage` is null when Cloudinary
 * is not configured: uploads are then refused and nothing is ever deleted.
 */
export function createMediaService({ storage = null, logger = console } = {}) {
  const enabled = Boolean(storage);

  /** Where each URL is used, as { [url]: [{ type, id, label }] }. */
  async function findUsages(urls) {
    const list = [...new Set(urls)].filter(Boolean);
    const usage = Object.fromEntries(list.map((u) => [u, []]));
    if (!list.length) return usage;
    const [events, categories, site] = await Promise.all([
      Event.find(
        { $or: [{ heroImage: { $in: list } }, { "featureSections.image": { $in: list } }, { gallery: { $in: list } }] },
        "title slug heroImage featureSections.image gallery",
      ).lean(),
      Category.find({ image: { $in: list } }, "name slug image").lean(),
      SiteContent.find({}, "key content").lean(),
    ]);
    for (const ev of events) {
      for (const url of new Set(eventImages(ev))) usage[url]?.push({ type: "event", id: String(ev._id), label: ev.title });
    }
    for (const c of categories) usage[c.image]?.push({ type: "category", id: String(c._id), label: c.name });
    for (const doc of site) {
      for (const url of new Set(stringsIn(doc.content))) usage[url]?.push({ type: "site", id: doc.key, label: doc.key === "homepage" ? "Homepage" : doc.key });
    }
    return usage;
  }

  async function destroyRecord(media) {
    await storage.destroy(media.publicId);
    await Media.deleteOne({ _id: media._id });
  }

  return {
    enabled,
    maxBytes: MAX_UPLOAD_BYTES,
    findUsages,

    async upload(buffer, { filename = "", userId = null } = {}) {
      if (!enabled) throw new HttpError(503, "MEDIA_NOT_CONFIGURED", "Image uploads are not set up on this server. Add the Cloudinary settings to server/.env.");
      if (!buffer?.length) throw new HttpError(400, "EMPTY_FILE", "The uploaded file is empty.");
      if (buffer.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "FILE_TOO_LARGE", "Images must be 10 MB or smaller.");
      if (!sniffImageType(buffer)) {
        throw new HttpError(415, "UNSUPPORTED_IMAGE", "Upload a JPG, PNG, WebP, GIF or AVIF image.");
      }
      let result;
      try {
        result = await storage.upload(buffer);
      } catch (err) {
        logger.error?.("[media] Cloudinary upload failed:", err?.message ?? err);
        const message = err?.http_code && err.http_code < 500 && err.message ? `Cloudinary rejected the image: ${err.message}` : "Couldn't upload to Cloudinary. Please try again.";
        throw new HttpError(502, "UPLOAD_FAILED", message);
      }
      const media = await Media.create({
        publicId: result.public_id,
        url: result.secure_url,
        filename: String(filename).slice(0, 200),
        format: result.format ?? "",
        bytes: result.bytes ?? buffer.length,
        width: result.width ?? 0,
        height: result.height ?? 0,
        uploadedBy: userId,
      });
      return media.toObject();
    },

    /**
     * Call after content stops using some images (deleted, replaced or
     * removed). Uploaded images that are no longer used anywhere are deleted
     * from Cloudinary. Never throws: content changes must not fail because
     * Cloudinary is unreachable; the periodic sweep retries later.
     */
    async release(urls) {
      if (!enabled) return 0;
      const candidates = [...new Set(urls)].filter((u) => typeof u === "string" && /^https:\/\//i.test(u));
      if (!candidates.length) return 0;
      let removed = 0;
      try {
        const records = await Media.find({ url: { $in: candidates } }).lean();
        if (!records.length) return 0;
        const usage = await findUsages(records.map((r) => r.url));
        for (const media of records) {
          if (usage[media.url]?.length) continue;
          try {
            await destroyRecord(media);
            removed++;
          } catch (err) {
            logger.error?.(`[media] Couldn't delete ${media.publicId} from Cloudinary:`, err?.message ?? err);
          }
        }
      } catch (err) {
        logger.error?.("[media] Clean-up failed:", err?.message ?? err);
      }
      return removed;
    },

    /** Delete one upload on request. Refuses while the site still uses it. */
    async remove(id) {
      const media = await Media.findById(id).lean();
      if (!media) return null;
      const used = (await findUsages([media.url]))[media.url];
      if (used.length) {
        throw new HttpError(409, "MEDIA_IN_USE", `This image is still used by: ${used.map((u) => u.label).join(", ")}. Remove it there first.`);
      }
      if (!enabled) throw new HttpError(503, "MEDIA_NOT_CONFIGURED", "Cloudinary is not configured, so the file can't be deleted from it.");
      try {
        await destroyRecord(media);
      } catch (err) {
        logger.error?.(`[media] Couldn't delete ${media.publicId} from Cloudinary:`, err?.message ?? err);
        throw new HttpError(502, "DELETE_FAILED", "Couldn't delete the image from Cloudinary. Please try again.");
      }
      return media;
    },

    /** Remove uploads that were never used (or whose content is long gone). */
    async sweepOrphans({ olderThanMs = ORPHAN_GRACE_MS } = {}) {
      if (!enabled) return 0;
      const stale = await Media.find({ createdAt: { $lt: new Date(Date.now() - olderThanMs) } }, "url").lean();
      return this.release(stale.map((m) => m.url));
    },
  };
}
