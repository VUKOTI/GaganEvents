import { Router } from "express";
import { Event } from "../../models/Event.js";
import { Category } from "../../models/Category.js";
import { Rating } from "../../models/Rating.js";
import { Testimonial } from "../../models/Testimonial.js";
import { HttpError, notFound } from "../../errors.js";
import { escapeRegex } from "../../validation.js";
import { eventImages } from "../../services/media.js";
import { createEventBody, listAdminEventsQuery, objectIdParam, updateEventBody } from "../../adminValidation.js";

const SORTS = {
  updated: { updatedAt: -1, _id: -1 },
  created: { createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
  rating: { ratingAverage: -1, ratingCount: -1, _id: 1 },
};

export function serializeAdminEvent(doc) {
  return {
    id: String(doc._id),
    slug: doc.slug,
    title: doc.title,
    subtitle: doc.subtitle ?? "",
    category: doc.category,
    shortDescription: doc.shortDescription,
    overview: doc.overview ?? "",
    heroImage: doc.heroImage,
    featureSections: (doc.featureSections ?? []).map(({ image, subheading, description }) => ({ image: image ?? "", subheading, description })),
    gallery: doc.gallery ?? [],
    highlights: doc.highlights ?? [],
    decorDetails: doc.decorDetails ?? "",
    timeline: doc.timeline ?? [],
    budgetRange: doc.budgetRange ?? "",
    youtubeEmbedLink: doc.youtubeEmbedLink ?? "",
    featured: Boolean(doc.featured),
    published: Boolean(doc.published),
    rating: { average: doc.ratingAverage ?? 0, count: doc.ratingCount ?? 0 },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function assertCategoryExists(slug) {
  if (!(await Category.exists({ slug }))) {
    throw new HttpError(400, "VALIDATION_ERROR", "The request contains invalid values.", [
      { field: "category", message: `Category "${slug}" does not exist. Create it first.` },
    ]);
  }
}

export function createAdminEventsRouter({ notify, media }) {
  const router = Router();

  router.get("/", async (req, res) => {
    const { q, category, status, featured, sort, page, limit } = listAdminEventsQuery.parse(req.query);
    const filter = {};
    if (category) filter.category = category;
    if (status) filter.published = status === "published";
    if (featured !== undefined) filter.featured = featured;
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ title: pattern }, { slug: pattern }, { subtitle: pattern }, { shortDescription: pattern }];
    }
    const [items, total] = await Promise.all([
      Event.find(filter, "-featureSections -gallery -overview -decorDetails -timeline -highlights")
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
    ]);
    res.json({
      data: items.map(serializeAdminEvent),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  });

  router.get("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const event = await Event.findById(id).lean();
    if (!event) throw notFound("Event not found.");
    res.json({ data: serializeAdminEvent(event) });
  });

  router.post("/", async (req, res) => {
    const body = createEventBody.parse(req.body ?? {});
    await assertCategoryExists(body.category);
    const event = await Event.create(body);
    await notify.contentUpdated({ type: "events", slug: event.slug });
    res.status(201).json({ data: serializeAdminEvent(event.toObject()) });
  });

  router.patch("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const body = updateEventBody.parse(req.body ?? {});
    if (body.category) await assertCategoryExists(body.category);
    const before = await Event.findById(id, "slug heroImage featureSections.image gallery").lean();
    if (!before) throw notFound("Event not found.");
    const event = await Event.findByIdAndUpdate(id, { $set: body }, { new: true, runValidators: true }).lean();
    const kept = new Set(eventImages(event));
    await media.release(eventImages(before).filter((url) => !kept.has(url)));
    await notify.contentUpdated({ type: "events", slug: event.slug, previousSlug: before.slug !== event.slug ? before.slug : undefined });
    res.json({ data: serializeAdminEvent(event) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const event = await Event.findByIdAndDelete(id).lean();
    if (!event) throw notFound("Event not found.");
    const [ratings, testimonials] = await Promise.all([
      Rating.deleteMany({ event: event._id }),
      Testimonial.updateMany({ event: event._id }, { $set: { event: null } }),
    ]);
    await media.release(eventImages(event));
    await notify.contentUpdated({ type: "events", slug: event.slug, deleted: true });
    res.json({
      data: { deleted: true, ratingsDeleted: ratings.deletedCount, testimonialsUnlinked: testimonials.modifiedCount },
    });
  });

  return router;
}
