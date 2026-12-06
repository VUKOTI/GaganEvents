import { Router } from "express";
import { z } from "zod";
import { Media } from "../../models/Media.js";
import { notFound } from "../../errors.js";
import { escapeRegex } from "../../validation.js";
import { objectIdParam } from "../../adminValidation.js";
import { serializeMedia } from "../../services/media.js";

const listQuery = z.object({
  q: z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string().trim().max(100).optional()),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});
const startBody = z.object({ filename: z.string().max(300).default("") }).strict();
const completeBody = z.object({ publicId: z.string().trim().min(1).max(300) }).strict();

export function createAdminMediaRouter({ media }) {
  const router = Router();

  router.get("/config", (_req, res) => {
    res.json({ data: { enabled: media.enabled, maxBytes: media.maxBytes } });
  });

  router.get("/", async (req, res) => {
    const { q, page, limit } = listQuery.parse(req.query);
    const filter = { status: "ready", ...(q ? { filename: new RegExp(escapeRegex(q), "i") } : {}) };
    const [items, total] = await Promise.all([
      Media.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Media.countDocuments(filter),
    ]);
    const usage = await media.findUsages(items.map((m) => m.url));
    res.json({
      data: items.map((m) => serializeMedia(m, usage[m.url] ?? [])),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), enabled: media.enabled },
    });
  });

  // 1. Signed permission for the browser to upload one image straight to Cloudinary.
  router.post("/uploads", async (req, res) => {
    const { filename } = startBody.parse(req.body ?? {});
    res.status(201).json({ data: await media.createUpload({ filename: filename.replace(/[\u0000-\u001f]/g, ""), userId: req.user._id }) });
  });

  // 2. After Cloudinary accepted the file: verify it and make it usable.
  router.post("/uploads/:id/complete", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const { publicId } = completeBody.parse(req.body ?? {});
    const doc = await media.completeUpload(id, { publicId });
    res.json({ data: serializeMedia(doc, []) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const removed = await media.remove(id);
    if (!removed) throw notFound("Image not found.");
    res.json({ data: { deleted: true } });
  });

  return router;
}
