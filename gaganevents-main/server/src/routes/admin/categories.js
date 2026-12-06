import { Router } from "express";
import { Category } from "../../models/Category.js";
import { Event } from "../../models/Event.js";
import { HttpError, notFound } from "../../errors.js";
import { createCategoryBody, objectIdParam, updateCategoryBody } from "../../adminValidation.js";

function serializeCategory(doc, counts) {
  const c = counts?.get(doc.slug);
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    description: doc.description ?? "",
    image: doc.image ?? "",
    sortOrder: doc.sortOrder ?? 0,
    eventCount: c?.total ?? 0,
    publishedCount: c?.published ?? 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function eventCounts() {
  const rows = await Event.aggregate([
    { $group: { _id: "$category", total: { $sum: 1 }, published: { $sum: { $cond: ["$published", 1, 0] } } } },
  ]);
  return new Map(rows.map((r) => [r._id, r]));
}

export function createAdminCategoriesRouter({ notify, media }) {
  const router = Router();

  router.get("/", async (_req, res) => {
    const [categories, counts] = await Promise.all([Category.find().sort({ sortOrder: 1, name: 1 }).lean(), eventCounts()]);
    res.json({ data: categories.map((c) => serializeCategory(c, counts)) });
  });

  router.post("/", async (req, res) => {
    const body = createCategoryBody.parse(req.body ?? {});
    const category = await Category.create(body);
    await notify.contentUpdated({ type: "categories" });
    res.status(201).json({ data: serializeCategory(category.toObject()) });
  });

  router.patch("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const body = updateCategoryBody.parse(req.body ?? {});
    const before = await Category.findById(id, "image").lean();
    if (!before) throw notFound("Category not found.");
    const category = await Category.findByIdAndUpdate(id, { $set: body }, { new: true, runValidators: true }).lean();
    if (!category) throw notFound("Category not found.");
    if (before.image && before.image !== category.image) await media.release([before.image]);
    await notify.contentUpdated({ type: "categories" });
    res.json({ data: serializeCategory(category, await eventCounts()) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const category = await Category.findById(id).lean();
    if (!category) throw notFound("Category not found.");
    const inUse = await Event.countDocuments({ category: category.slug });
    if (inUse > 0) {
      throw new HttpError(
        409,
        "CATEGORY_IN_USE",
        `This category is used by ${inUse} ${inUse === 1 ? "event" : "events"}. Move or delete those events first.`,
      );
    }
    await Category.deleteOne({ _id: id });
    await media.release([category.image]);
    await notify.contentUpdated({ type: "categories" });
    res.json({ data: { deleted: true } });
  });

  return router;
}
