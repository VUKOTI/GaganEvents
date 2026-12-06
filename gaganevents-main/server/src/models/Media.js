import mongoose from "mongoose";

/**
 * An image uploaded through the admin panel and stored on Cloudinary.
 *
 * `pending` – a signed upload was handed to the browser (see services/media.js);
 * `ready`   – Cloudinary confirmed the file and its `url` can be used.
 *
 * Content (events, categories, homepage) stores the plain `url`; this record
 * maps it back to the Cloudinary `publicId` so the file can be deleted once
 * nothing on the site uses it. Images that were not uploaded here (bundled
 * keys, pasted URLs, other files in the Cloudinary account) have no record
 * and are never touched.
 */
const mediaSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    status: { type: String, enum: ["pending", "ready"], default: "pending" },
    publicId: { type: String },
    url: { type: String },
    filename: { type: String, trim: true, maxlength: 200, default: "" },
    format: { type: String, default: "" },
    bytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "AdminUser", default: null },
  },
  { timestamps: true },
);

const whenSet = (field) => ({ unique: true, partialFilterExpression: { [field]: { $type: "string" } } });
mediaSchema.index({ publicId: 1 }, { name: "publicId_when_set", ...whenSet("publicId") });
mediaSchema.index({ url: 1 }, { name: "url_when_set", ...whenSet("url") });
mediaSchema.index({ status: 1, createdAt: -1 });

export const Media = mongoose.models.Media || mongoose.model("Media", mediaSchema);
