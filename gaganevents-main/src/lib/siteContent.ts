import type { HomepageContent } from "./api";

/**
 * The homepage copy the site shipped with (mirrors DEFAULT_HOMEPAGE in
 * server/src/siteContent.js). It is shown only until the editable version
 * loads from the API, or if the API is unreachable. This is brand copy, not
 * event, testimonial or rating data.
 */
export const DEFAULT_HOMEPAGE: HomepageContent = {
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
  testimonials: { eyebrow: "Client love", title: "What our clients say" },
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
  settings: { ratingModeration: false },
};

const CACHE_KEY = "gagan-events:homepage";

export function readCachedHomepage(): HomepageContent | undefined {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as HomepageContent) : undefined;
  } catch {
    return undefined;
  }
}

export function writeCachedHomepage(content: HomepageContent) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(content));
  } catch {
    /* storage unavailable */
  }
}

/** "+91 98484 42233" -> "tel:+919848442233" */
export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
