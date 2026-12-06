import { z } from "zod";
import { SLUG_PATTERN } from "./models/Event.js";

const slug = (label) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .toLowerCase()
    .max(120, `${label} is too long`)
    .regex(SLUG_PATTERN, `${label} may only contain letters, numbers and hyphens`);

const booleanFlag = z
  .enum(["true", "false", "1", "0"], { message: "must be true or false" })
  .transform((v) => v === "true" || v === "1");

/** Query parameters arrive as strings (or arrays when repeated); keep the first value. */
const single = (schema) =>
  z.preprocess((v) => (Array.isArray(v) ? v[0] : v === "" ? undefined : v), schema);

export const EVENT_SORTS = ["featured", "rating", "newest", "title"];

export const listEventsQuery = z.object({
  q: single(z.string().trim().max(100, "search text must be 100 characters or fewer").optional()),
  category: single(
    z
      .string()
      .trim()
      .toLowerCase()
      .max(60)
      .regex(SLUG_PATTERN, "category may only contain letters, numbers and hyphens")
      .optional(),
  ).transform((v) => (v === "all" ? undefined : v)),
  featured: single(booleanFlag.optional()),
  minRating: single(z.coerce.number().min(0, "minRating must be between 0 and 5").max(5, "minRating must be between 0 and 5").optional()),
  sort: single(z.enum(EVENT_SORTS, { message: `sort must be one of: ${EVENT_SORTS.join(", ")}` }).default("featured")),
  page: single(z.coerce.number().int("page must be a whole number").min(1).max(1000).default(1)),
  limit: single(z.coerce.number().int("limit must be a whole number").min(1).max(50, "limit must be 50 or less").default(12)),
});

export const eventParams = z.object({ slug: slug("event slug") });

export const ratingSummaryQuery = z.object({
  clientId: single(z.string().trim().regex(/^[A-Za-z0-9_-]{8,64}$/, "clientId is invalid").optional()),
});

export const createRatingBody = z
  .object({
    score: z
      .number({ required_error: "score is required", invalid_type_error: "score must be a number" })
      .int("score must be a whole number")
      .min(1, "score must be between 1 and 5")
      .max(5, "score must be between 1 and 5"),
    comment: z.string().trim().max(500, "comment must be 500 characters or fewer").optional().default(""),
    clientId: z
      .string({ required_error: "clientId is required" })
      .trim()
      .regex(/^[A-Za-z0-9_-]{8,64}$/, "clientId must be 8–64 letters, numbers, hyphens or underscores"),
  })
  .strict();

export const listTestimonialsQuery = z.object({
  event: single(slug("event").optional()),
  featured: single(booleanFlag.optional()),
  limit: single(z.coerce.number().int().min(1).max(50, "limit must be 50 or less").default(12)),
});

/** Escape user input before using it inside a RegExp. */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
