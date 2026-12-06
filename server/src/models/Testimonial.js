import mongoose from "mongoose";

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    /** Optional context such as "Wedding, Vijayawada" or "HR Director, Acme". */
    role: { type: String, trim: true, maxlength: 160, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", default: null, index: true },
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
  },
  { timestamps: true },
);

testimonialSchema.index({ published: 1, featured: -1, createdAt: -1 });

export const Testimonial =
  mongoose.models.Testimonial || mongoose.model("Testimonial", testimonialSchema);
