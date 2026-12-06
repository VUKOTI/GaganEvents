import mongoose from "mongoose";

export const ADMIN_ROLES = ["admin", "editor"];

const adminUserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    /**
     * admin  – full access, including managing team members
     * editor – manage events, categories, testimonials, homepage and ratings
     */
    role: { type: String, enum: ADMIN_ROLES, default: "editor" },
    passwordHash: { type: String, required: true, select: false },
    active: { type: Boolean, default: true },
    failedLoginCount: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const AdminUser = mongoose.models.AdminUser || mongoose.model("AdminUser", adminUserSchema);
