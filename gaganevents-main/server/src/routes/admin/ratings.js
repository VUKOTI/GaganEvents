import { Router } from "express";
import { Rating } from "../../models/Rating.js";
import { notFound } from "../../errors.js";
import { escapeRegex } from "../../validation.js";
import { bulkRatingsBody, listRatingsQuery, objectIdParam, updateRatingBody } from "../../adminValidation.js";
import { recalculateMany } from "../../services/ratings.js";

export function serializeAdminRating(doc) {
  const event = doc.event && typeof doc.event === "object" && doc.event.slug ? doc.event : null;
  return {
    id: String(doc._id),
    score: doc.score,
    comment: doc.comment ?? "",
    status: doc.status ?? "approved",
    event: event ? { id: String(event._id), slug: event.slug, title: event.title } : null,
    /** Shortened so admins can spot repeat raters without exposing the full id. */
    client: String(doc.clientId ?? "").slice(0, 8),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    moderatedAt: doc.moderatedAt ?? null,
  };
}

const ACTION_STATUS = { approve: "approved", hide: "hidden", pending: "pending" };

export function createAdminRatingsRouter({ notify }) {
  const router = Router();

  /** Recalculate affected events from stored ratings and push the new numbers live. */
  const refresh = async (eventIds) => {
    const summaries = await recalculateMany(eventIds);
    await Promise.all(summaries.map((s) => notify.ratingUpdated(s)));
    return summaries;
  };

  router.get("/", async (req, res) => {
    const { q, status, event, score, withComment, page, limit } = listRatingsQuery.parse(req.query);
    const filter = {};
    if (status) filter.status = status;
    if (event) filter.event = event;
    if (score) filter.score = score;
    // Searching the text and the with/without-comment filter must both apply.
    const comment = [];
    if (withComment === true) comment.push({ comment: { $ne: "" } });
    if (withComment === false) comment.push({ comment: "" });
    if (q) comment.push({ comment: { $regex: escapeRegex(q), $options: "i" } });
    if (comment.length) filter.$and = comment;

    const [items, total, counts] = await Promise.all([
      Rating.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: "event", select: "slug title" })
        .lean(),
      Rating.countDocuments(filter),
      Rating.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    ]);
    const byStatus = { approved: 0, pending: 0, hidden: 0 };
    counts.forEach((c) => (byStatus[c._id ?? "approved"] = c.n));

    res.json({
      data: items.map(serializeAdminRating),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), byStatus },
    });
  });

  router.patch("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const { status } = updateRatingBody.parse(req.body ?? {});
    const rating = await Rating.findByIdAndUpdate(
      id,
      { $set: { status, moderatedAt: new Date(), moderatedBy: req.user._id } },
      { new: true },
    )
      .populate({ path: "event", select: "slug title" })
      .lean();
    if (!rating) throw notFound("Rating not found.");
    if (rating.event) await refresh([rating.event._id]);
    res.json({ data: serializeAdminRating(rating) });
  });

  router.delete("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const rating = await Rating.findByIdAndDelete(id).lean();
    if (!rating) throw notFound("Rating not found.");
    await refresh([rating.event]);
    res.json({ data: { deleted: true } });
  });

  router.post("/bulk", async (req, res) => {
    const { ids, action } = bulkRatingsBody.parse(req.body ?? {});
    const affected = await Rating.find({ _id: { $in: ids } }, "event").lean();
    let changed;
    if (action === "delete") {
      changed = (await Rating.deleteMany({ _id: { $in: ids } })).deletedCount;
    } else {
      changed = (
        await Rating.updateMany(
          { _id: { $in: ids } },
          { $set: { status: ACTION_STATUS[action], moderatedAt: new Date(), moderatedBy: req.user._id } },
        )
      ).modifiedCount;
    }
    await refresh(affected.map((r) => r.event));
    res.json({ data: { action, matched: affected.length, changed } });
  });

  return router;
}
