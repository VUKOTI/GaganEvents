import mongoose from "mongoose";
import { z } from "zod";
import { SLUG_PATTERN } from "./models/Event.js";
import { RATING_STATUSES } from "./models/Rating.js";
import { ADMIN_ROLES } from "./models/AdminUser.js";
import { imageRef } from "./siteContent.js";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./auth/password.js";

const single = (schema) => z.preprocess((v) => (Array.isArray(v) ? v[0] : v === "" ? undefined : v), schema);
const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const str = (max, label = "This field") => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optStr = (max) => z.string().trim().max(max).default("");

export const objectIdParam = z.object({
  id: z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid id"),
});
export const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid id");

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(120)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens (e.g. garden-wedding)");

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Accept embed, watch and youtu.be links; store the embed form. */
const youtube = z
  .string()
  .trim()
  .max(300)
  .transform((v, ctx) => {
    if (!v) return "";
    const m =
      v.match(/^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/embed\/([\w-]{6,20})/) ||
      v.match(/^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:.*&)?v=([\w-]{6,20})/) ||
      v.match(/^https:\/\/youtu\.be\/([\w-]{6,20})/);
    if (!m) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a YouTube video link" });
      return z.NEVER;
    }
    return `https://www.youtube.com/embed/${m[1]}`;
  });

// ------------------------------------------------------------------ auth

export const loginBody = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid e-mail address").max(254),
    password: z.string().min(1, "Password is required").max(PASSWORD_MAX_LENGTH),
  })
  .strict();

const newPassword = z.string().min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`).max(PASSWORD_MAX_LENGTH);

export const changePasswordBody = z
  .object({ currentPassword: z.string().min(1, "Current password is required").max(PASSWORD_MAX_LENGTH), newPassword })
  .strict();

// ---------------------------------------------------------------- events

const eventFields = {
  title: str(200, "Title"),
  slug: slugField,
  subtitle: optStr(300),
  category: slugField,
  shortDescription: str(600, "Short description"),
  overview: optStr(6000),
  heroImage: imageRef,
  featureSections: z
    .array(
      z.object({
        image: z.union([z.literal(""), imageRef]).default(""),
        subheading: str(200, "Feature heading"),
        description: str(4000, "Feature description"),
      }),
    )
    .max(12, "At most 12 feature sections"),
  gallery: z.array(imageRef).max(30, "At most 30 gallery images"),
  highlights: z.array(str(300, "Highlight")).max(30),
  decorDetails: optStr(4000),
  timeline: z.array(str(300, "Timeline entry")).max(40),
  budgetRange: optStr(100),
  youtubeEmbedLink: youtube.default(""),
  featured: z.boolean(),
  published: z.boolean(),
};

export const createEventBody = z
  .object({
    ...eventFields,
    slug: slugField.optional(),
    overview: eventFields.overview,
    featureSections: eventFields.featureSections.default([]),
    gallery: eventFields.gallery.default([]),
    highlights: eventFields.highlights.default([]),
    timeline: eventFields.timeline.default([]),
    featured: z.boolean().default(false),
    published: z.boolean().default(false),
  })
  .strict()
  .transform((v) => ({ ...v, slug: v.slug || slugify(v.title) }));

export const updateEventBody = z.object(eventFields).partial().strict();

export const listAdminEventsQuery = z.object({
  q: single(z.string().trim().max(100).optional()),
  category: single(slugField.optional()),
  status: single(z.enum(["published", "draft"]).optional()),
  featured: single(bool.optional()),
  sort: single(z.enum(["updated", "title", "rating", "created"]).default("updated")),
  page: single(z.coerce.number().int().min(1).max(1000).default(1)),
  limit: single(z.coerce.number().int().min(1).max(100).default(20)),
});

// ------------------------------------------------------------ categories

export const createCategoryBody = z
  .object({
    name: str(80, "Name"),
    slug: slugField.optional(),
    description: optStr(400),
    image: z.union([z.literal(""), imageRef]).default(""),
    sortOrder: z.number().int().min(-1000).max(1000).default(0),
  })
  .strict()
  .transform((v) => ({ ...v, slug: v.slug || slugify(v.name) }));

export const updateCategoryBody = z
  .object({
    name: str(80, "Name"),
    description: optStr(400),
    image: z.union([z.literal(""), imageRef]),
    sortOrder: z.number().int().min(-1000).max(1000),
  })
  .partial()
  .strict();

// ---------------------------------------------------------- testimonials

const testimonialFields = {
  name: str(120, "Name"),
  role: optStr(160),
  message: str(1500, "Message"),
  event: z.union([z.null(), objectId]).default(null),
  featured: z.boolean().default(false),
  published: z.boolean().default(true),
};
export const createTestimonialBody = z.object(testimonialFields).strict();
export const updateTestimonialBody = z
  .object({ ...testimonialFields, event: z.union([z.null(), objectId]), featured: z.boolean(), published: z.boolean() })
  .partial()
  .strict();

export const listTestimonialsAdminQuery = z.object({
  q: single(z.string().trim().max(100).optional()),
  status: single(z.enum(["published", "hidden"]).optional()),
  featured: single(bool.optional()),
  event: single(objectId.optional()),
  page: single(z.coerce.number().int().min(1).max(1000).default(1)),
  limit: single(z.coerce.number().int().min(1).max(100).default(20)),
});

// --------------------------------------------------------------- ratings

export const listRatingsQuery = z.object({
  q: single(z.string().trim().max(100).optional()),
  status: single(z.enum(RATING_STATUSES).optional()),
  event: single(objectId.optional()),
  score: single(z.coerce.number().int().min(1).max(5).optional()),
  withComment: single(bool.optional()),
  page: single(z.coerce.number().int().min(1).max(1000).default(1)),
  limit: single(z.coerce.number().int().min(1).max(100).default(25)),
});

export const updateRatingBody = z.object({ status: z.enum(RATING_STATUSES) }).strict();

export const bulkRatingsBody = z
  .object({
    ids: z.array(objectId).min(1, "Select at least one rating").max(200),
    action: z.enum(["approve", "hide", "pending", "delete"]),
  })
  .strict();

// ----------------------------------------------------------------- users

export const createUserBody = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid e-mail address").max(254),
    name: str(120, "Name"),
    role: z.enum(ADMIN_ROLES),
    password: newPassword,
  })
  .strict();

export const updateUserBody = z
  .object({ name: str(120, "Name"), role: z.enum(ADMIN_ROLES), active: z.boolean() })
  .partial()
  .strict();

export const resetPasswordBody = z.object({ password: newPassword }).strict();
