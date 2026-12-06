import { z } from "zod";
import { SiteContent } from "./models/SiteContent.js";

export const SERVICE_ICONS = ["palette", "utensils", "clipboard", "sparkles", "heart", "camera", "music", "star", "gift", "users"];

/** The homepage copy that shipped with the site. Used to initialise the database. */
export const DEFAULT_HOMEPAGE = {
  hero: {
    eyebrow: "Weddings · Corporate · Celebrations",
    title: "Discover the celebration that feels like",
    highlight: "you.",
    subtitle:
      "Explore curated wedding and corporate event themes by Gagan Events. Compare ideas, see what guests rate highest, and start planning across Andhra Pradesh & Telangana.",
    image: "hero-wedding",
    searchPlaceholder: "Garden wedding, gala, sangeet…",
  },
  categories: {
    eyebrow: "Browse by category",
    title: "Find your kind of celebration",
    description: "From intimate ceremonies to grand corporate galas — start with the occasion you're planning.",
  },
  featured: {
    eyebrow: "Featured",
    title: "Signature event experiences",
    description: "Hand-picked themes our team loves to bring to life.",
  },
  ratings: {
    title: "Rated by real guests, updated live",
    description:
      "Every rating is stored and averaged on our servers. When someone rates an event, these numbers update instantly for everyone browsing.",
  },
  about: {
    eyebrow: "Why Gagan Events",
    title: "Crafting timeless celebrations",
    description:
      "With over a decade of experience, we transform your vision into an unforgettable reality — from intimate weddings to grand corporate galas — with meticulous attention to detail.",
    services: [
      { icon: "palette", title: "Themes & décor", text: "Mandaps, florals, lighting and entrances designed around your story." },
      { icon: "utensils", title: "Catering & buffet displays", text: "Menus and presentation that feel as good as they taste." },
      { icon: "clipboard", title: "End-to-end management", text: "One team coordinating vendors, timelines and the day itself." },
    ],
  },
  testimonials: {
    eyebrow: "Client love",
    title: "What our clients say",
  },
  cta: {
    title: "Ready to create your dream event?",
    description:
      "Let's transform your vision into an extraordinary celebration. Contact us today for a complimentary consultation.",
  },
  contact: {
    phones: ["+91 98484 42233", "+91 73064 42233"],
    email: "gaganevents.vja@gmail.com",
    addressLines: ["Jammichettu Road, Near ANR Towers,", "Prasadampadu, Vijayawada, AP"],
    footerTagline:
      "Crafting extraordinary celebrations that become timeless memories. Premium wedding and corporate event management, décor and catering across Andhra Pradesh & Telangana.",
    social: { instagram: "", youtube: "", facebook: "" },
  },
  settings: {
    /** When true, new and edited ratings stay hidden until an admin approves them. */
    ratingModeration: false,
  },
};

const text = (max, { required = true } = {}) =>
  required ? z.string().trim().min(1, "This field is required").max(max) : z.string().trim().max(max);
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "Must be an https:// link")
  .default("");

export const imageRef = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => /^[A-Za-z0-9_-]{1,60}$/.test(v) || /^https:\/\/[^\s"'<>]+$/i.test(v),
    "Use a bundled image name (e.g. theme-garden) or an https:// image URL",
  );

const section = z.object({ eyebrow: text(80, { required: false }), title: text(160), description: text(600, { required: false }) });

export const homepageSchema = z
  .object({
    hero: z.object({
      eyebrow: text(80, { required: false }),
      title: text(160),
      highlight: text(60, { required: false }),
      subtitle: text(600, { required: false }),
      image: imageRef,
      searchPlaceholder: text(80, { required: false }),
    }),
    categories: section,
    featured: section,
    ratings: z.object({ title: text(160), description: text(600, { required: false }) }),
    about: section.extend({
      services: z
        .array(z.object({ icon: z.enum(SERVICE_ICONS), title: text(80), text: text(300) }))
        .max(6, "At most 6 services"),
    }),
    testimonials: z.object({ eyebrow: text(80, { required: false }), title: text(160) }),
    cta: z.object({ title: text(160), description: text(600, { required: false }) }),
    contact: z.object({
      phones: z
        .array(z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "Enter a valid phone number"))
        .max(4),
      email: z.union([z.literal(""), z.string().trim().email("Enter a valid e-mail address").max(254)]),
      addressLines: z.array(text(120)).max(4),
      footerTagline: text(400, { required: false }),
      social: z.object({ instagram: optionalUrl, youtube: optionalUrl, facebook: optionalUrl }),
    }),
    settings: z.object({ ratingModeration: z.boolean() }),
  })
  .strict();

/** Deep-merge stored content over defaults so newly added fields always exist. */
function withDefaults(stored, defaults = DEFAULT_HOMEPAGE) {
  if (Array.isArray(defaults)) return Array.isArray(stored) ? stored : defaults;
  if (defaults && typeof defaults === "object") {
    const out = {};
    for (const key of Object.keys(defaults)) out[key] = withDefaults(stored?.[key], defaults[key]);
    return out;
  }
  return stored === undefined || stored === null ? defaults : stored;
}

export async function getHomepage() {
  const doc = await SiteContent.findOne({ key: "homepage" }).lean();
  return { content: withDefaults(doc?.content), updatedAt: doc?.updatedAt ?? null };
}

export async function ensureHomepage() {
  await SiteContent.updateOne(
    { key: "homepage" },
    { $setOnInsert: { key: "homepage", content: DEFAULT_HOMEPAGE } },
    { upsert: true },
  );
}

export async function isRatingModerationOn() {
  const doc = await SiteContent.findOne({ key: "homepage" }, { "content.settings": 1 }).lean();
  return Boolean(doc?.content?.settings?.ratingModeration);
}
