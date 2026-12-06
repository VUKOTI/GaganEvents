import { randomBytes } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { Media } from "../models/Media.js";
import { Event } from "../models/Event.js";
import { Category } from "../models/Category.js";
import { SiteContent } from "../models/SiteContent.js";
import { HttpError } from "../errors.js";

/** Cloudinary's free-plan limit for a single image, and the most we accept. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_FORMATS = "jpg,png,webp,gif,avif";
/** Applied by Cloudinary to every stored original: cap at 3000px and recompress. */
const INCOMING_TRANSFORMATION = "c_limit,w_3000,h_3000,q_auto:good";

/** Uploads older than this that nothing uses (e.g. a form that was never saved) are removed. */
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;
/** Signed upload permissions expire after an hour, so unfinished ones are dead after this. */
const PENDING_GRACE_MS = 2 * 60 * 60 * 1000;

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

const httpCodeOf = (err) => err?.error?.http_code ?? err?.http_code;

/**
 * Real Cloudinary access. Tests inject a fake with the same shape. The API
 * secret never leaves the server: it only signs upload parameters.
 */
export function createCloudinaryStorage({ cloudName, apiKey, apiSecret, folder }) {
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return {
    cloudName,
    apiKey,
    folder,
    sign: (params) => cloudinary.utils.api_sign_request(params, apiSecret),
    resource: (publicId) => cloudinary.api.resource(publicId, { resource_type: "image", type: "upload" }),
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
 *
 * Upload flow (works within Vercel's 4.5 MB request limit, because the file
 * goes from the browser straight to Cloudinary):
 *   1. createUpload  – record a pending upload under a random id we choose and
 *                      sign Cloudinary upload parameters for exactly that id.
 *   2. the browser posts the file to Cloudinary with those parameters.
 *   3. completeUpload – confirm with Cloudinary that the file exists and fits
 *                      the limits, then mark it ready to use.
 * Only ids we generated are ever deleted, never other files in the account.
 */
export function createMediaService({ storage = null, logger = console } = {}) {
  const enabled = Boolean(storage);
  const notConfigured = () =>
    new HttpError(503, "MEDIA_NOT_CONFIGURED", "Image uploads are not set up on this server. Add the Cloudinary settings to the environment.");

  /** Cloudinary may or may not put the folder in the public id (fixed vs dynamic folders). */
  const candidateIds = (token) => [...new Set([storage?.folder ? `${storage.folder}/${token}` : token, token])];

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
    if (media.publicId) await storage.destroy(media.publicId);
    else for (const id of candidateIds(media.token)) await storage.destroy(id);
    await Media.deleteOne({ _id: media._id });
  }

  return {
    enabled,
    maxBytes: MAX_UPLOAD_BYTES,
    findUsages,

    /** Step 1: a signed, single-use permission to upload one image to Cloudinary. */
    async createUpload({ filename = "", userId = null } = {}) {
      if (!enabled) throw notConfigured();
      const token = `img_${randomBytes(12).toString("hex")}`;
      const media = await Media.create({ token, filename: String(filename).slice(0, 200), uploadedBy: userId });
      const params = {
        allowed_formats: ALLOWED_FORMATS,
        public_id: token,
        timestamp: Math.floor(Date.now() / 1000),
        transformation: INCOMING_TRANSFORMATION,
        ...(storage.folder ? { folder: storage.folder } : {}),
      };
      return {
        id: String(media._id),
        uploadUrl: storage.uploadUrl ?? `https://api.cloudinary.com/v1_1/${storage.cloudName}/image/upload`,
        fields: { ...params, api_key: storage.apiKey, signature: storage.sign(params) },
        maxBytes: MAX_UPLOAD_BYTES,
      };
    },

    /** Step 3: verify the file on Cloudinary and make it available. */
    async completeUpload(id, { publicId }) {
      if (!enabled) throw notConfigured();
      const media = await Media.findById(id);
      if (!media) throw new HttpError(404, "NOT_FOUND", "This upload has expired. Please upload the image again.");
      if (media.status === "ready") return media.toObject();
      if (!candidateIds(media.token).includes(publicId)) {
        throw new HttpError(400, "INVALID_UPLOAD", "That upload doesn't belong to this request.");
      }
      let info;
      try {
        info = await storage.resource(publicId);
      } catch (err) {
        if (httpCodeOf(err) === 404) throw new HttpError(400, "INVALID_UPLOAD", "The image wasn't found on Cloudinary. Please upload it again.");
        logger.error?.("[media] Cloudinary lookup failed:", err?.error?.message ?? err?.message ?? err);
        throw new HttpError(502, "UPLOAD_FAILED", "Couldn't confirm the upload with Cloudinary. Please try again.");
      }
      if ((info.bytes ?? 0) > MAX_UPLOAD_BYTES) {
        await storage.destroy(publicId).catch(() => {});
        await Media.deleteOne({ _id: media._id });
        throw new HttpError(413, "FILE_TOO_LARGE", "Images must be 10 MB or smaller.");
      }
      media.set({
        status: "ready",
        publicId,
        url: info.secure_url,
        format: info.format ?? "",
        bytes: info.bytes ?? 0,
        width: info.width ?? 0,
        height: info.height ?? 0,
      });
      await media.save();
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
        const records = await Media.find({ status: "ready", url: { $in: candidates } }).lean();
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
      const media = await Media.findOne({ _id: id, status: "ready" }).lean();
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

    /** Remove uploads that were never used or never finished. Returns how many were removed. */
    async sweepOrphans({ olderThanMs = ORPHAN_GRACE_MS, pendingOlderThanMs = PENDING_GRACE_MS } = {}) {
      if (!enabled) return 0;
      let removed = 0;
      const pending = await Media.find({ status: "pending", createdAt: { $lt: new Date(Date.now() - pendingOlderThanMs) } }).lean();
      for (const media of pending) {
        try {
          await destroyRecord(media);
          removed++;
        } catch (err) {
          logger.error?.(`[media] Couldn't remove unfinished upload ${media.token}:`, err?.message ?? err);
        }
      }
      const stale = await Media.find({ status: "ready", createdAt: { $lt: new Date(Date.now() - olderThanMs) } }, "url").lean();
      return removed + (await this.release(stale.map((m) => m.url)));
    },
  };
}
