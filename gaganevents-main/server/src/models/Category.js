import mongoose from "mongoose";
import { SLUG_PATTERN } from "./Event.js";

const categorySchema = new mongoose.Schema(
  {
    /** Referenced by Event.category. Immutable once created so event links never break. */
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      immutable: true,
      match: [SLUG_PATTERN, "slug may only contain lowercase letters, numbers and hyphens"],
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 400, default: "" },
    /** Optional cover image (bundled asset key or https URL). Falls back to an event image. */
    image: { type: String, trim: true, default: "" },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);
