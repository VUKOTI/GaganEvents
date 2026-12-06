import mongoose from "mongoose";

/** How long change events are kept for pages that poll /api/updates. */
export const CHANGE_RETENTION_MS = 60 * 60 * 1000;

/**
 * A short-lived record of something that changed (a rating, edited content),
 * mirroring the Socket.IO broadcasts. Pages that can't hold a live connection
 * (the site on Vercel) poll /api/updates and apply the same events.
 */
const changeEventSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    at: { type: Date, default: Date.now },
  },
  { versionKey: false, minimize: false },
);

changeEventSchema.index({ at: 1 }, { expireAfterSeconds: CHANGE_RETENTION_MS / 1000 });

export const ChangeEvent = mongoose.models.ChangeEvent || mongoose.model("ChangeEvent", changeEventSchema);
