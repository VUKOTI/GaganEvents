import mongoose from "mongoose";

/**
 * An image uploaded through the admin panel and stored on Cloudinary.
 *
 * Content (events, categories, homepage) stores the plain `url`; this record
 * maps it back to the Cloudinary `publicId` so the file can be deleted from
 * Cloudinary once nothing on the site uses it any more (services/media.js).
 * Images that were not uploaded here (bundled keys, pasted URLs) have no
 * record and are never touched.
 */
const mediaSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true, unique: true },
    filename: { type: String, trim: true, maxlength: 200, default: "" },
    format: { type: String, default: "" },
    bytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
  },
  { timestamps: true },
);

mediaSchema.index({ createdAt: -1 });

export const Media = mongoose.models.Media || mongoose.model("Media", mediaSchema);
