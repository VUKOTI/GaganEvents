import mongoose from "mongoose";

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const featureSectionSchema = new mongoose.Schema(
  {
    image: { type: String, trim: true, default: "" },
    subheading: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
  },
  { _id: false },
);

const eventSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [SLUG_PATTERN, "slug may only contain lowercase letters, numbers and hyphens"],
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subtitle: { type: String, trim: true, maxlength: 300, default: "" },
    category: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [SLUG_PATTERN, "category may only contain lowercase letters, numbers and hyphens"],
      index: true,
    },
    shortDescription: { type: String, required: true, trim: true, maxlength: 600 },
    overview: { type: String, trim: true, maxlength: 6000, default: "" },
    /** An image key bundled with the frontend (e.g. "theme-garden") or an absolute https URL. */
    heroImage: { type: String, required: true, trim: true },
    featureSections: { type: [featureSectionSchema], default: [] },
    gallery: { type: [String], default: [] },
    highlights: { type: [String], default: [] },
    decorDetails: { type: String, trim: true, maxlength: 4000, default: "" },
    timeline: { type: [String], default: [] },
    budgetRange: { type: String, trim: true, maxlength: 100, default: "" },
    youtubeEmbedLink: { type: String, trim: true, default: "" },
    featured: { type: Boolean, default: false, index: true },
    published: { type: Boolean, default: true, index: true },

    // Cached rating statistics. The ratings collection is the source of truth;
    // these are recomputed from it after every rating write (services/ratings.js).
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    ratingStatsAt: { type: Date, default: null },
  },
  { timestamps: true },
);

eventSchema.index({ ratingAverage: -1, ratingCount: -1 });

export const Event = mongoose.models.Event || mongoose.model("Event", eventSchema);
