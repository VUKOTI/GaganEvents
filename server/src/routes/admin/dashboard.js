import { Router } from "express";
import { Event } from "../../models/Event.js";
import { Category } from "../../models/Category.js";
import { Rating } from "../../models/Rating.js";
import { Testimonial } from "../../models/Testimonial.js";
import { serializeAdminRating } from "./ratings.js";

const round2 = (n) => Math.round(n * 100) / 100;

export function createAdminDashboardRouter() {
  const router = Router();

  router.get("/", async (_req, res) => {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [eventStats, categoryCount, testimonialStats, ratingStats, ratingAvg, ratingsThisWeek, topRated, recent, perCategory, categories] =
      await Promise.all([
        Event.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              published: { $sum: { $cond: ["$published", 1, 0] } },
              featured: { $sum: { $cond: [{ $and: ["$featured", "$published"] }, 1, 0] } },
            },
          },
        ]),
        Category.countDocuments(),
        Testimonial.aggregate([
          { $group: { _id: null, total: { $sum: 1 }, published: { $sum: { $cond: ["$published", 1, 0] } } } },
        ]),
        Rating.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
        Rating.aggregate([{ $match: { status: "approved" } }, { $group: { _id: null, avg: { $avg: "$score" }, n: { $sum: 1 } } }]),
        Rating.countDocuments({ createdAt: { $gte: since } }),
        Event.find({ ratingCount: { $gt: 0 } }, "slug title category ratingAverage ratingCount published")
          .sort({ ratingAverage: -1, ratingCount: -1 })
          .limit(5)
          .lean(),
        Rating.find().sort({ updatedAt: -1 }).limit(8).populate({ path: "event", select: "slug title" }).lean(),
        Event.aggregate([
          {
            $group: {
              _id: "$category",
              events: { $sum: 1 },
              published: { $sum: { $cond: ["$published", 1, 0] } },
              ratings: { $sum: "$ratingCount" },
              ratingTotal: { $sum: { $multiply: ["$ratingAverage", "$ratingCount"] } },
            },
          },
          { $sort: { events: -1 } },
        ]),
        Category.find({}, "slug name").lean(),
      ]);

    const names = new Map(categories.map((c) => [c.slug, c.name]));
    const byStatus = { approved: 0, pending: 0, hidden: 0 };
    ratingStats.forEach((r) => (byStatus[r._id ?? "approved"] = r.n));
    const e = eventStats[0] ?? { total: 0, published: 0, featured: 0 };
    const t = testimonialStats[0] ?? { total: 0, published: 0 };

    res.json({
      data: {
        events: { total: e.total, published: e.published, drafts: e.total - e.published, featured: e.featured },
        categories: { total: categoryCount },
        testimonials: { total: t.total, published: t.published, hidden: t.total - t.published },
        ratings: {
          total: byStatus.approved + byStatus.pending + byStatus.hidden,
          ...byStatus,
          average: ratingAvg[0] ? round2(ratingAvg[0].avg) : 0,
          lastSevenDays: ratingsThisWeek,
        },
        topRated: topRated.map((ev) => ({
          id: String(ev._id),
          slug: ev.slug,
          title: ev.title,
          category: names.get(ev.category) ?? ev.category,
          published: ev.published,
          rating: { average: ev.ratingAverage, count: ev.ratingCount },
        })),
        recentRatings: recent.map(serializeAdminRating),
        categoryBreakdown: perCategory.map((c) => ({
          slug: c._id,
          name: names.get(c._id) ?? c._id,
          events: c.events,
          published: c.published,
          ratings: c.ratings,
          average: c.ratings ? round2(c.ratingTotal / c.ratings) : 0,
        })),
      },
    });
  });

  return router;
}
