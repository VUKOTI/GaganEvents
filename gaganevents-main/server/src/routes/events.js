import { Router } from "express";
import { Event } from "../models/Event.js";
import { Category } from "../models/Category.js";
import { Rating } from "../models/Rating.js";
import { notFound } from "../errors.js";
import {
  createRatingBody,
  escapeRegex,
  eventParams,
  listEventsQuery,
  ratingSummaryQuery,
} from "../validation.js";
import { serializeEventDetail, serializeEventSummary } from "../serializers.js";
import {
  computeRatingStats,
  recalculateEventRating,
  toPublicSummary,
  upsertRating,
} from "../services/ratings.js";
import { isRatingModerationOn } from "../siteContent.js";

const SUMMARY_FIELDS =
  "slug title subtitle category shortDescription heroImage budgetRange featured ratingAverage ratingCount createdAt";

const SORTS = {
  featured: { featured: -1, ratingAverage: -1, createdAt: -1, _id: 1 },
  rating: { ratingAverage: -1, ratingCount: -1, title: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
  title: { title: 1, _id: 1 },
};

async function findPublishedEvent(slug, projection) {
  const event = await Event.findOne({ slug, published: true }, projection).lean();
  if (!event) throw notFound(`No event found with slug "${slug}".`);
  return event;
}

export async function categoryNames() {
  const rows = await Category.find({}, "slug name").lean();
  return new Map(rows.map((c) => [c.slug, c.name]));
}

const yourRatingOf = (r) =>
  r
    ? {
        score: r.score,
        comment: r.comment,
        updatedAt: r.updatedAt,
        // "public" counts towards the average; "pending" awaits review; "hidden" was removed by moderators.
        visibility: r.status === "approved" ? "public" : r.status === "pending" ? "pending" : "hidden",
      }
    : null;

/**
 * @param {{ ratingLimiter: import("express").RequestHandler, notify: { ratingUpdated: Function, ratingSubmitted: Function } }} deps
 */
export function createEventsRouter({ ratingLimiter, notify }) {
  const router = Router();

  // GET /api/events — list, search and filter events.
  router.get("/", async (req, res) => {
    const { q, category, featured, minRating, sort, page, limit } = listEventsQuery.parse(req.query);

    const filter = { published: true };
    if (category) filter.category = category;
    if (featured !== undefined) filter.featured = featured;
    if (minRating !== undefined && minRating > 0) {
      filter.ratingAverage = { $gte: minRating };
      filter.ratingCount = { $gt: 0 };
    }
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { title: pattern },
        { subtitle: pattern },
        { shortDescription: pattern },
        { category: pattern },
      ];
    }

    const [events, total, names] = await Promise.all([
      Event.find(filter, SUMMARY_FIELDS)
        .sort(SORTS[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
      categoryNames(),
    ]);

    res.json({
      data: events.map((e) => serializeEventSummary(e, names)),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), sort },
    });
  });

  // GET /api/events/:slug — full event details with live rating summary.
  router.get("/:slug", async (req, res) => {
    const { slug } = eventParams.parse(req.params);
    const event = await findPublishedEvent(slug);
    const [stats, names] = await Promise.all([computeRatingStats(event._id), categoryNames()]);
    res.json({ data: serializeEventDetail(event, toPublicSummary(stats), names) });
  });

  // GET /api/events/:slug/ratings — rating summary (and the visitor's own rating, if any).
  router.get("/:slug/ratings", async (req, res) => {
    const { slug } = eventParams.parse(req.params);
    const { clientId } = ratingSummaryQuery.parse(req.query);
    const event = await findPublishedEvent(slug, "_id slug");

    const [stats, mine, moderation] = await Promise.all([
      computeRatingStats(event._id),
      clientId ? Rating.findOne({ event: event._id, clientId }, "score comment status updatedAt").lean() : null,
      isRatingModerationOn(),
    ]);

    res.json({
      data: {
        eventId: String(event._id),
        slug: event.slug,
        ...toPublicSummary(stats),
        moderation,
        yourRating: yourRatingOf(mine),
      },
    });
  });

  // POST /api/events/:slug/ratings — submit (or update) a rating.
  router.post("/:slug/ratings", ratingLimiter, async (req, res) => {
    const { slug } = eventParams.parse(req.params);
    const body = createRatingBody.parse(req.body ?? {});
    const event = await findPublishedEvent(slug, "_id slug");

    const { created, rating } = await upsertRating({
      eventId: event._id,
      clientId: body.clientId,
      score: body.score,
      comment: body.comment,
      moderation: await isRatingModerationOn(),
    });
    const summary = toPublicSummary(await recalculateEventRating(event._id));

    const payload = { eventId: String(event._id), slug: event.slug, rating: summary };
    await notify.ratingUpdated(payload);
    // Lets the admin panel refresh its moderation queue; carries no rating content.
    await notify.ratingSubmitted({ slug: event.slug, status: rating.status });

    res.status(created ? 201 : 200).json({
      data: {
        created,
        yourRating: yourRatingOf(rating),
        summary: { eventId: payload.eventId, slug: payload.slug, ...summary },
      },
    });
  });

  return router;
}

/** GET /api/categories — managed categories that have at least one published event. */
export function createCategoriesRouter() {
  const router = Router();
  router.get("/", async (_req, res) => {
    const [rows, categories] = await Promise.all([
      Event.aggregate([
        { $match: { published: true } },
        { $sort: { featured: -1, ratingAverage: -1, createdAt: 1 } },
        {
          $group: {
            _id: "$category",
            eventCount: { $sum: 1 },
            image: { $first: "$heroImage" },
            ratingCount: { $sum: "$ratingCount" },
            ratingTotal: { $sum: { $multiply: ["$ratingAverage", "$ratingCount"] } },
          },
        },
      ]),
      Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
    ]);
    const stats = new Map(rows.map((r) => [r._id, r]));

    res.json({
      data: categories
        .filter((c) => stats.has(c.slug))
        .map((c) => {
          const r = stats.get(c.slug);
          return {
            slug: c.slug,
            name: c.name,
            description: c.description ?? "",
            eventCount: r.eventCount,
            image: c.image || r.image,
            rating: {
              average: r.ratingCount ? Math.round((r.ratingTotal / r.ratingCount) * 100) / 100 : 0,
              count: r.ratingCount,
            },
          };
        }),
    });
  });
  return router;
}
