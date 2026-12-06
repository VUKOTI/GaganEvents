import mongoose from "mongoose";

/**
 * Editable site content, one document per key (currently only "homepage").
 * The shape is enforced by the Zod schema in siteContent.js on every write.
 */
const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
  },
  { timestamps: true, minimize: false },
);

export const SiteContent = mongoose.models.SiteContent || mongoose.model("SiteContent", siteContentSchema);
