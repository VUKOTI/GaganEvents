import { Router } from "express";
import { Event } from "../models/Event.js";
import { Testimonial } from "../models/Testimonial.js";
import { notFound } from "../errors.js";
import { listTestimonialsQuery } from "../validation.js";
import { serializeTestimonial } from "../serializers.js";

export function createTestimonialsRouter() {
  const router = Router();

  // GET /api/testimonials?event=<slug>&featured=true&limit=12
  router.get("/", async (req, res) => {
    const { event: eventSlug, featured, limit } = listTestimonialsQuery.parse(req.query);

    const filter = { published: true };
    if (featured !== undefined) filter.featured = featured;
    if (eventSlug) {
      const event = await Event.findOne({ slug: eventSlug, published: true }, "_id").lean();
      if (!event) throw notFound(`No event found with slug "${eventSlug}".`);
      filter.event = event._id;
    }

    const testimonials = await Testimonial.find(filter)
      .sort({ featured: -1, createdAt: -1, _id: 1 })
      .limit(limit)
      .populate({ path: "event", select: "slug title", match: { published: true } })
      .lean();

    res.json({ data: testimonials.map(serializeTestimonial) });
  });

  return router;
}
