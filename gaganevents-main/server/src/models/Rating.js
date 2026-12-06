import mongoose from "mongoose";

export const RATING_STATUSES = ["approved", "pending", "hidden"];

const ratingSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    score: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: "score must be a whole number" },
    },
    comment: { type: String, trim: true, maxlength: 500, default: "" },
    /**
     * Anonymous, browser-generated identifier. It lets a visitor change their
     * rating instead of stacking duplicates; it is not an authentication token.
     */
    clientId: { type: String, required: true, trim: true, maxlength: 64 },
    /**
     * approved – counts towards the public average
     * pending  – waiting for an admin (when rating moderation is switched on)
     * hidden   – removed from public stats by an admin
     */
    status: { type: String, enum: RATING_STATUSES, default: "approved", index: true },
    moderatedAt: { type: Date, default: null },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
  },
  { timestamps: true },
);

// One rating per visitor per event; resubmitting updates the existing record.
ratingSchema.index({ event: 1, clientId: 1 }, { unique: true });
ratingSchema.index({ event: 1, updatedAt: -1 });

export const Rating = mongoose.models.Rating || mongoose.model("Rating", ratingSchema);
