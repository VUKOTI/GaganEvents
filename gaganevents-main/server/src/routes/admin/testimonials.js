import { Router } from "express";
import { Testimonial } from "../../models/Testimonial.js";
import { Event } from "../../models/Event.js";
import { HttpError, notFound } from "../../errors.js";
import { escapeRegex } from "../../validation.js";
import {
  createTestimonialBody,
  listTestimonialsAdminQuery,
  objectIdParam,
  updateTestimonialBody,
} from "../../adminValidation.js";

function serialize(doc) {
  const event = doc.event && typeof doc.event === "object" && doc.event.slug ? doc.event : null;
  return {
    id: String(doc._id),
    name: doc.name,
    role: doc.role ?? "",
    message: doc.message,
    event: event ? { id: String(event._id), slug: event.slug, title: event.title } : null,
    featured: Boolean(doc.featured),
    published: Boolean(doc.published),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function assertEvent(eventId) {
  if (eventId && !(await Event.exists({ _id: eventId }))) {
    throw new HttpError(400, "VALIDATION_ERROR", "The request contains invalid values.", [
      { field: "event", message: "That event no longer exists" },
    ]);
  }
}

const populateEvent = { path: "event", select: "slug title" };

export function createAdminTestimonialsRouter({ notify }) {
  const router = Router();

  router.get("/", async (req, res) => {
    const { q, status, featured, event, page, limit } = listTestimonialsAdminQuery.parse(req.query);
    const filter = {};
    if (status) filter.published = status === "published";
    if (featured !== undefined) filter.featured = featured;
    if (event) filter.event = event;
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: pattern }, { role: pattern }, { message: pattern }];
    }
    const [items, total] = await Promise.all([
      Testimonial.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate(populateEvent)
        .lean(),
      Testimonial.countDocuments(filter),
    ]);
    res.json({ data: items.map(serialize), meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  });

  router.post("/", async (req, res) => {
    const body = createTestimonialBody.parse(req.body ?? {});
    await assertEvent(body.event);
    const created = await Testimonial.create(body);
    const doc = await Testimonial.findById(created._id).populate(populateEvent).lean();
    await notify.contentUpdated({ type: "testimonials" });
    res.status(201).json({ data: serialize(doc) });
  });

  router.patch("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const body = updateTestimonialBody.parse(req.body ?? {});
    if (body.event) await assertEvent(body.event);
    const doc = await Testimonial.findByIdAndUpdate(id, { $set: body }, { new: true, runValidators: true })
      .populate(populateEvent)
      .lean();
    if (!doc) throw notFound("Testimonial not found.");
    await notify.contentUpdated({ type: "testimonials" });
    res.json({ data: serialize(doc) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const doc = await Testimonial.findByIdAndDelete(id).lean();
    if (!doc) throw notFound("Testimonial not found.");
    await notify.contentUpdated({ type: "testimonials" });
    res.json({ data: { deleted: true } });
  });

  return router;
}
