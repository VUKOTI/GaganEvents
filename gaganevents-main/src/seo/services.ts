/**
 * Service landing pages (one URL per service: /wedding-decoration etc.).
 *
 * Only services the business already advertises on this site are listed:
 * weddings (ceremonies, receptions, sangeet nights, destination weddings),
 * décor (mandaps, florals, lighting, entrances), catering & buffet displays,
 * corporate events and end-to-end event management. To add a service that
 * Gagan Events genuinely offers (e.g. birthday decoration), add one entry
 * here: the route, sitemap, navigation and metadata pick it up automatically.
 *
 * Deliberately not separate pages: "marriage decoration" (same service as
 * wedding decoration; a second page would be duplicate content, so the
 * wording is covered on /wedding-decoration instead).
 */
import type { Faq } from "./content";
import { OG_IMAGES } from "./site";

export interface ServiceOffering {
  title: string;
  text: string;
}

export interface Service {
  slug: string;
  /** Short name for menus and cards. */
  name: string;
  /** <title> (keep under ~60 characters). */
  title: string;
  /** Meta description (keep under ~160 characters). */
  description: string;
  h1: string;
  eyebrow: string;
  /** One-line summary for cards and the services hub. */
  summary: string;
  /** Bundled image key (src/lib/images.ts) for the page hero. */
  heroImage: string;
  ogImage: string;
  intro: string[];
  offeringsHeading: string;
  offerings: ServiceOffering[];
  /** Related themes from the events API. */
  events?: { category?: string; q?: string; heading: string };
  faqs: Faq[];
  related: string[];
}

export const SERVICES: Service[] = [
  {
    slug: "wedding-decoration",
    name: "Wedding Decoration",
    title: "Wedding & Marriage Decoration in Vijayawada | Gagan Events",
    description:
      "Wedding and marriage decoration in Vijayawada: mandaps, stage décor, florals, lighting and entrances designed around your theme, across AP & Telangana.",
    h1: "Wedding & Marriage Decoration in Vijayawada",
    eyebrow: "Weddings",
    summary: "Mandaps, wedding stages, florals, lighting and grand entrances designed around your story.",
    heroImage: "hero-wedding",
    ogImage: OG_IMAGES.wedding,
    intro: [
      "Your wedding décor sets the mood for every ritual, photograph and memory of the day. Gagan Events designs and builds complete wedding and marriage decoration in Vijayawada and across Andhra Pradesh and Telangana: from the mandap and stage to the floral work, lighting and the entrance your guests walk through.",
      "We start with how you want the day to feel, whether that is a traditional temple-style ceremony, a garden celebration or a clean, modern look, and turn it into a single, coordinated design. Browse our [wedding themes](/events?category=wedding) for inspiration, then talk to us about making one your own.",
    ],
    offeringsHeading: "What our wedding decoration covers",
    offerings: [
      { title: "Mandap and wedding stage décor", text: "Traditional and contemporary mandaps and stages, built to suit your rituals, venue size and photography." },
      { title: "Floral decoration", text: "Floral arrangements for the mandap, backdrops, aisles, ceilings and tables." },
      { title: "Lighting design", text: "Warm ambient lighting, fairy lights, chandeliers and accent lighting that look beautiful in person and on camera." },
      { title: "Entrance and pathway décor", text: "Welcome arches, pathways and photo-friendly entrances that set the tone from the first step." },
      { title: "Themed décor", text: "Temple, garden, vintage, modern minimalist and other themes, coordinated across every space." },
      { title: "Table and seating décor", text: "Guest seating, table settings and centrepieces that match the rest of the design." },
    ],
    events: { category: "wedding", heading: "Wedding themes you can book" },
    faqs: [
      {
        q: "Which areas do you provide wedding decoration in?",
        a: "We are based in Vijayawada and work on weddings across Andhra Pradesh and Telangana. Share your venue and date and we will confirm availability.",
      },
      {
        q: "Can you decorate according to our own theme or colours?",
        a: "Yes. Our themes are starting points: colours, flowers, stage design and lighting are all customised to your preferences, traditions and venue.",
      },
      {
        q: "How much does wedding decoration cost?",
        a: "It depends on the venue size, theme, flowers and lighting you choose. Each theme on our events page shows an indicative budget range, and we give you a detailed quote after understanding your requirements.",
      },
      {
        q: "Do you also handle catering and event management for weddings?",
        a: "Yes. Alongside décor we offer [catering and buffet displays](/catering-services) and [end-to-end event management](/event-management), so one team can coordinate the whole celebration.",
      },
    ],
    related: ["reception-decoration", "sangeet-decoration", "destination-weddings", "catering-services"],
  },
  {
    slug: "reception-decoration",
    name: "Reception Decoration",
    title: "Wedding Reception Decoration in Vijayawada | Gagan Events",
    description:
      "Elegant wedding reception decoration in Vijayawada: reception stages, backdrops, lighting, entrances and table décor, designed and set up by Gagan Events.",
    h1: "Wedding Reception Decoration",
    eyebrow: "Receptions",
    summary: "Reception stages, backdrops, lighting and table décor for an elegant evening celebration.",
    heroImage: "theme-vintage",
    ogImage: OG_IMAGES.decor,
    intro: [
      "The reception is where the couple meets every guest, and where most of the evening's photographs are taken. Gagan Events designs reception decoration that looks elegant in person and stunning on camera, built around a stage that frames the couple.",
      "We plan the stage, backdrop, lighting, entrance and guest areas as one design, so the venue feels complete from the moment guests arrive. Reception décor can follow the same theme as your [wedding decoration](/wedding-decoration) or take on a completely different evening look.",
    ],
    offeringsHeading: "What we design for receptions",
    offerings: [
      { title: "Reception stage and backdrop", text: "A statement stage with floral, fabric or lighting backdrops, sized for your venue and photography." },
      { title: "Evening lighting", text: "Chandeliers, warm washes and accent lighting that create atmosphere once the sun goes down." },
      { title: "Entrance and photo areas", text: "Welcoming entrances and dedicated photo spots for guests." },
      { title: "Table settings and centrepieces", text: "Coordinated table décor for dining and guest seating areas." },
      { title: "Buffet and dining displays", text: "Presentation for food counters and buffet areas, with [catering](/catering-services) available from our team." },
    ],
    events: { category: "wedding", heading: "Themes that work beautifully for receptions" },
    faqs: [
      {
        q: "Can the reception have a different theme from the wedding?",
        a: "Yes. Many couples choose a traditional look for the wedding and a modern or vintage style for the reception. We can design both, or just the reception.",
      },
      {
        q: "Do you set up and remove the décor?",
        a: "Our team handles the installation before the event and coordinates the timing with your venue. Tell us the venue's access times and we plan around them.",
      },
      {
        q: "How early should we contact you?",
        a: "As early as you can, especially for popular wedding dates. Once your date and venue are fixed, contact us and we will confirm availability.",
      },
    ],
    related: ["wedding-decoration", "sangeet-decoration", "catering-services", "event-management"],
  },
  {
    slug: "sangeet-decoration",
    name: "Sangeet Decoration",
    title: "Sangeet Night Decoration & Setup | Gagan Events",
    description:
      "Colourful sangeet night decoration in Vijayawada: stages, dance floors, lighting and themed décor for a high-energy pre-wedding celebration.",
    h1: "Sangeet Night Decoration",
    eyebrow: "Sangeet nights",
    summary: "Vibrant stages, dance floors and lighting for a high-energy pre-wedding celebration.",
    heroImage: "theme-sangeet",
    ogImage: OG_IMAGES.sangeet,
    intro: [
      "A sangeet is the most energetic night of the wedding celebrations, full of music, dance performances and family moments. Gagan Events creates sangeet décor that matches that energy: bold colours, a performance-ready stage and lighting that makes every dance look spectacular.",
      "See our [Sangeet & Bollywood Night theme](/events/sangeet-bollywood-night) for an example, and we will tailor the colours, stage layout and seating to your family's performances and guest count.",
    ],
    offeringsHeading: "What we set up for a sangeet",
    offerings: [
      { title: "Performance stage", text: "A stage designed for dance performances, with space, backdrops and lighting planned around the programme." },
      { title: "Dance floor and lighting", text: "LED dance floors and stage lighting that bring energy to the night." },
      { title: "Colourful themed décor", text: "Vibrant drapes, florals and props in the colour palette you choose." },
      { title: "Seating and lounge areas", text: "Comfortable seating for families and guests to enjoy the performances." },
    ],
    events: { q: "sangeet", heading: "Sangeet themes" },
    faqs: [
      {
        q: "Can you design the stage around our dance performances?",
        a: "Yes. Share the number of performances and how you plan to use the stage, and we will plan its size, layout and lighting accordingly.",
      },
      {
        q: "Can you decorate the sangeet, wedding and reception together?",
        a: "Yes. We regularly plan décor across the full set of wedding events so each one feels distinct but connected. See [wedding decoration](/wedding-decoration) and [reception decoration](/reception-decoration).",
      },
    ],
    related: ["wedding-decoration", "reception-decoration", "event-management"],
  },
  {
    slug: "destination-weddings",
    name: "Destination Weddings",
    title: "Destination Wedding Planning & Décor | Gagan Events",
    description:
      "Destination wedding décor and planning by Gagan Events: beach, garden and outdoor wedding setups, coordinated by one team from Vijayawada.",
    h1: "Destination Wedding Planning & Décor",
    eyebrow: "Destination weddings",
    summary: "Beach, garden and outdoor wedding setups, coordinated end to end by one team.",
    heroImage: "theme-beach",
    ogImage: OG_IMAGES.beach,
    intro: [
      "A destination wedding brings your closest people together somewhere special, and it needs careful planning to feel effortless. Gagan Events designs and coordinates destination wedding décor, from beach ceremonies with flowing drapes to garden and forest-inspired setups.",
      "Explore our [Beach Destination Wedding](/events/beach-destination-wedding) and [Enchanted Garden Wedding](/events/enchanted-garden-wedding) themes, then contact us with your preferred location and dates to discuss what is possible.",
    ],
    offeringsHeading: "How we help with destination weddings",
    offerings: [
      { title: "Outdoor ceremony décor", text: "Ceremony setups for beaches, gardens and open-air venues, planned around the setting and the weather." },
      { title: "Theme design", text: "A consistent look across the ceremony, dining and celebration spaces." },
      { title: "Coordination", text: "Planning timelines, vendors and set-up so the day runs smoothly. See [event management](/event-management)." },
      { title: "Catering and dining", text: "Menus and buffet presentation through our [catering services](/catering-services)." },
    ],
    events: { category: "wedding", heading: "Wedding themes for destination celebrations" },
    faqs: [
      {
        q: "Where can you plan a destination wedding?",
        a: "Tell us the location you have in mind and your dates. We are based in Vijayawada and will confirm what we can arrange for your chosen venue.",
      },
      {
        q: "Can you handle the full event, not just the décor?",
        a: "Yes. Our team can coordinate décor, catering and the event timeline together. Contact us to discuss the scope.",
      },
    ],
    related: ["wedding-decoration", "event-management", "catering-services"],
  },
  {
    slug: "corporate-events",
    name: "Corporate Events",
    title: "Corporate Event Management in Vijayawada | Gagan Events",
    description:
      "Corporate event management and décor in Vijayawada: gala dinners, product launches, awards nights and conferences, planned and set up by Gagan Events.",
    h1: "Corporate Event Management & Décor",
    eyebrow: "Corporate",
    summary: "Gala dinners, product launches, awards nights and conferences with professional staging.",
    heroImage: "hero-corporate",
    ogImage: OG_IMAGES.corporate,
    intro: [
      "Corporate events represent your brand, so every detail needs to look polished and run on time. Gagan Events plans and designs corporate events in Vijayawada and across Andhra Pradesh and Telangana, including gala dinners, product launches, awards ceremonies and conferences.",
      "We handle staging, branding-friendly décor, lighting and guest experience, and coordinate the schedule so your team can focus on your guests. Browse our [corporate event themes](/events?category=corporate) for ideas.",
    ],
    offeringsHeading: "Corporate events we manage",
    offerings: [
      { title: "Gala dinners", text: "Elegant evening events with premium dining, stage programmes and entertainment." },
      { title: "Product launches", text: "Stage reveals and immersive brand experiences designed to make an impact." },
      { title: "Awards ceremonies", text: "Red-carpet arrivals, stage production and well-paced award presentations." },
      { title: "Conferences and meetings", text: "Professional stage, seating and branding setups for business events." },
      { title: "Catering", text: "Menus and buffet presentation for corporate guests through our [catering services](/catering-services)." },
    ],
    events: { category: "corporate", heading: "Corporate event themes" },
    faqs: [
      {
        q: "Can you include our company branding in the décor?",
        a: "Yes. We plan stage backdrops, signage areas and colour schemes so your branding fits naturally into the event design.",
      },
      {
        q: "Do you manage the full event or only the décor?",
        a: "Either. We can provide décor and staging only, or coordinate the event end to end, including catering and the run of show.",
      },
      {
        q: "Which cities do you cover for corporate events?",
        a: "We are based in Vijayawada and work across Andhra Pradesh and Telangana. Contact us with your venue to confirm.",
      },
    ],
    related: ["event-management", "catering-services", "wedding-decoration"],
  },
  {
    slug: "catering-services",
    name: "Catering & Buffet",
    title: "Catering & Buffet Display Services | Gagan Events Vijayawada",
    description:
      "Catering and buffet display services for weddings, receptions and corporate events in Vijayawada, with menus and presentation planned alongside your décor.",
    h1: "Catering & Buffet Display Services",
    eyebrow: "Catering",
    summary: "Menus and buffet presentation that feel as good as they taste.",
    heroImage: "feature-catering",
    ogImage: OG_IMAGES.catering,
    intro: [
      "Food is one of the things guests remember most. Gagan Events offers catering and buffet displays for weddings, receptions and corporate events, with presentation that matches the rest of your event design.",
      "Because our catering and [décor](/wedding-decoration) teams plan together, buffet counters, dining areas and table settings look like part of one celebration rather than an afterthought.",
    ],
    offeringsHeading: "What our catering service includes",
    offerings: [
      { title: "Menu planning", text: "Menus planned around your guests, the occasion and your preferences." },
      { title: "Buffet displays", text: "Attractive buffet counters and food presentation designed to match your theme." },
      { title: "Dining area set-up", text: "Table settings and dining spaces coordinated with the event décor." },
      { title: "Weddings and corporate events", text: "Catering for [weddings](/wedding-decoration), [receptions](/reception-decoration) and [corporate events](/corporate-events)." },
    ],
    faqs: [
      {
        q: "Can we book catering without décor?",
        a: "Contact us with your event details and we will let you know how we can help. Many clients choose both so the dining area matches the rest of the event.",
      },
      {
        q: "Can the menu be customised?",
        a: "Yes. Menus are planned around your guests, the type of event and your preferences.",
      },
    ],
    related: ["wedding-decoration", "reception-decoration", "corporate-events", "event-management"],
  },
  {
    slug: "event-management",
    name: "Event Management",
    title: "Event Planners & Management in Vijayawada | Gagan Events",
    description:
      "End-to-end event planning and management in Vijayawada: one team coordinating décor, catering, vendors and timelines for weddings and corporate events.",
    h1: "Event Planning & Management in Vijayawada",
    eyebrow: "End-to-end management",
    summary: "One team coordinating décor, catering, vendors and timelines on the day.",
    heroImage: "feature-entrance",
    ogImage: OG_IMAGES.decor,
    intro: [
      "Planning a wedding or corporate event means managing dozens of moving parts. Gagan Events offers end-to-end event planning and management in Vijayawada, so one team coordinates the décor, catering, vendors and timeline, and you can enjoy the occasion.",
      "With over a decade of experience creating celebrations across Andhra Pradesh and Telangana, our team plans each event in detail and is on site to make sure the day runs to plan.",
    ],
    offeringsHeading: "What end-to-end management includes",
    offerings: [
      { title: "Planning and design", text: "Understanding your vision and budget, and turning it into a clear plan and design." },
      { title: "Décor and set-up", text: "[Wedding decoration](/wedding-decoration), [reception](/reception-decoration) and [corporate](/corporate-events) staging handled by our own team." },
      { title: "Catering", text: "Menus and buffet presentation through our [catering services](/catering-services)." },
      { title: "Vendor and timeline coordination", text: "One point of contact coordinating vendors, schedules and the run of the day." },
    ],
    events: { heading: "Events we bring to life" },
    faqs: [
      {
        q: "What is the difference between event management and decoration only?",
        a: "With decoration only, we design and set up the décor. With event management, we also coordinate catering, vendors and the timeline so the whole event is handled by one team.",
      },
      {
        q: "What types of events do you manage?",
        a: "Weddings and their related functions (such as receptions and sangeet nights) and corporate events such as galas, product launches, awards ceremonies and conferences.",
      },
      {
        q: "How do we get started?",
        a: "Call or email us with your event type, date, venue and guest count. We will arrange a consultation to understand your requirements.",
      },
    ],
    related: ["wedding-decoration", "corporate-events", "catering-services", "destination-weddings"],
  },
];

export function getService(slug: string): Service | undefined {
  return SERVICES.find((s) => s.slug === slug);
}

export const SERVICES_HUB = {
  path: "/services",
  title: "Event Decoration & Management Services | Gagan Events",
  description:
    "Explore Gagan Events services: wedding and marriage decoration, reception and sangeet décor, destination weddings, catering and corporate event management.",
  h1: "Our Services",
  intro:
    "From the first idea to the last guest leaving, Gagan Events designs, decorates and manages celebrations across Vijayawada, Andhra Pradesh and Telangana. Choose a service to learn more.",
};

/** The working process shown on every service page. */
export const PROCESS_STEPS = [
  { title: "Consultation", text: "Tell us about your event, date, venue and ideas." },
  { title: "Design & proposal", text: "We suggest a theme, décor plan and quote tailored to you." },
  { title: "Preparation", text: "We finalise details and coordinate everything ahead of the day." },
  { title: "Set-up & the day", text: "Our team installs the décor and makes sure everything runs to plan." },
];
