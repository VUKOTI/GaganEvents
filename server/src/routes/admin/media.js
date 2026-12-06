import express, { Router } from "express";
import { z } from "zod";
import { Media } from "../../models/Media.js";
import { HttpError, notFound } from "../../errors.js";
import { escapeRegex } from "../../validation.js";
import { objectIdParam } from "../../adminValidation.js";
import { serializeMedia } from "../../services/media.js";

const listQuery = z.object({
  q: z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string().trim().max(100).optional()),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export function createAdminMediaRouter({ media }) {
  const router = Router();

  // Raw image bytes, not multipart: the file's type is checked from its bytes.
  const rawImage = express.raw({ type: () => true, limit: media.maxBytes });
  const parseImage = (req, res, next) =>
    rawImage(req, res, (err) => {
      if (err?.type === "entity.too.large") return next(new HttpError(413, "FILE_TOO_LARGE", "Images must be 10 MB or smaller."));
      next(err);
    });

  router.get("/config", (_req, res) => {
    res.json({ data: { enabled: media.enabled, maxBytes: media.maxBytes } });
  });

  router.get("/", async (req, res) => {
    const { q, page, limit } = listQuery.parse(req.query);
    const filter = q ? { filename: new RegExp(escapeRegex(q), "i") } : {};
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

  router.post("/", parseImage, async (req, res) => {
    let filename = "";
    try {
      filename = decodeURIComponent(String(req.get("X-File-Name") ?? "")).replace(/[\u0000-\u001f]/g, "");
    } catch {
      filename = "";
    }
    const doc = await media.upload(Buffer.isBuffer(req.body) ? req.body : null, { filename, userId: req.user._id });
    res.status(201).json({ data: serializeMedia(doc, []) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const removed = await media.remove(id);
    if (!removed) throw notFound("Image not found.");
    res.json({ data: { deleted: true } });
  });

  return router;
}
