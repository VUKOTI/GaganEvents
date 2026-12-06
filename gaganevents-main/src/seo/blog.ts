/**
 * Blog articles: practical guides that answer questions people search for
 * before booking a decorator. Each article links to the relevant service
 * pages. Add a new article by adding an entry here; the route, sitemap and
 * metadata are generated from it.
 */
import type { ContentBlock } from "./content";
import { OG_IMAGES } from "./site";

export interface BlogPost {
  slug: string;
  title: string;
  /** <title> (keep under ~60 characters). */
  seoTitle: string;
  description: string;
  /** ISO date (YYYY-MM-DD). */
  published: string;
  updated?: string;
  heroImage: string;
  ogImage: string;
  readingMinutes: number;
  body: ContentBlock[];
  relatedServices: string[];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "wedding-stage-decoration-ideas",
    title: "Wedding Stage Decoration Ideas That Look Beautiful in Photos",
    seoTitle: "Wedding Stage Decoration Ideas | Gagan Events Blog",
    description:
      "Practical wedding stage decoration ideas, from traditional mandaps to modern backdrops, with tips on lighting, flowers and photography.",
    published: "2026-12-07",
    heroImage: "feature-mandap",
    ogImage: OG_IMAGES.decor,
    readingMinutes: 5,
    body: [
      {
        type: "p",
        text: "The wedding stage is the backdrop for the most important moments of the day and for almost every family photograph. A good stage design is not just about looking grand; it has to suit your rituals, your venue and the way the photos and videos will be taken. Here are ideas we use when designing stages, and what to think about for each.",
      },
      { type: "h2", text: "1. Traditional temple-style mandap" },
      {
        type: "p",
        text: "Carved pillars, brass elements, marigold and jasmine strings and warm lighting create a classic, sacred feel that suits South Indian ceremonies beautifully. Our [Traditional Temple Theme](/events/traditional-temple-theme-decor) is built around this look.",
      },
      { type: "h2", text: "2. Floral wall backdrop" },
      {
        type: "p",
        text: "A dense wall of flowers behind the couple photographs well from every angle. Choose two or three main colours that match the outfits and keep the rest of the stage simple so the flowers stand out.",
      },
      { type: "h2", text: "3. Modern minimalist stage" },
      {
        type: "p",
        text: "Clean lines, a restrained colour palette and a few statement pieces create a contemporary look. Minimalist designs rely on good lighting and quality materials rather than quantity. See our [Modern Minimalist Wedding](/events/modern-minimalist-wedding) theme for an example.",
      },
      { type: "h2", text: "4. Garden and nature-inspired stage" },
      {
        type: "p",
        text: "Greenery, cascading flowers and fairy lights work especially well for outdoor or evening functions. This style moves easily between the wedding and the reception.",
      },
      { type: "h2", text: "Tips for a stage that photographs well" },
      {
        type: "ul",
        items: [
          "Plan the lighting with the stage, not after it. Soft, even front lighting keeps faces clear in photos.",
          "Leave enough depth on the stage for rituals, family members and the photographer to move around.",
          "Keep the area directly behind the couple uncluttered so they remain the focus.",
          "Match the stage colours with the outfits, or choose a neutral base that works with anything.",
          "Check the venue's ceiling height and access times early; they affect what can be built.",
        ],
      },
      {
        type: "p",
        text: "If you would like help choosing a stage design for your venue, explore our [wedding decoration](/wedding-decoration) service or [contact us](/#contact) for a consultation.",
      },
    ],
    relatedServices: ["wedding-decoration", "reception-decoration"],
  },
  {
    slug: "budget-friendly-wedding-decoration-ideas",
    title: "Budget-Friendly Marriage Decoration Ideas That Still Feel Grand",
    seoTitle: "Budget-Friendly Marriage Decoration Ideas | Gagan Events",
    description:
      "How to plan beautiful marriage decoration on a budget: where to spend, where to save, and ideas that make a big visual impact.",
    published: "2026-12-07",
    heroImage: "feature-florals",
    ogImage: OG_IMAGES.wedding,
    readingMinutes: 5,
    body: [
      {
        type: "p",
        text: "A beautiful wedding does not need the biggest budget; it needs the budget spent in the right places. These ideas help you prioritise so your decoration feels grand where it matters most.",
      },
      { type: "h2", text: "Spend on what guests and cameras see most" },
      {
        type: "p",
        text: "The stage or mandap appears in nearly every photograph, so it deserves the largest share of the décor budget. The entrance is the second priority, because it creates the first impression. Areas guests pass through quickly can be kept simple.",
      },
      { type: "h2", text: "Let lighting do the heavy lifting" },
      {
        type: "p",
        text: "Good lighting makes modest décor look rich. Warm fairy lights, uplighting on walls and a few focused spotlights can transform a venue for a fraction of the cost of extra flowers.",
      },
      { type: "h2", text: "Choose flowers wisely" },
      {
        type: "ul",
        items: [
          "Use seasonal and locally available flowers.",
          "Concentrate flowers on the stage and entrance instead of spreading them thinly everywhere.",
          "Combine flowers with fabric drapes and greenery to add volume.",
          "Ask your decorator which arrangements can be reused between functions.",
        ],
      },
      { type: "h2", text: "Reuse décor across functions" },
      {
        type: "p",
        text: "If your haldi, sangeet, wedding and reception are at the same venue or on consecutive days, parts of the décor can often be reused or restyled. Plan all the functions together from the start; it is usually more economical than designing each one separately.",
      },
      { type: "h2", text: "Pick a theme with a clear focus" },
      {
        type: "p",
        text: "A clear theme with a limited colour palette looks more intentional than many competing ideas, and costs less. Each theme on our [events page](/events) shows an indicative budget range to help you compare options.",
      },
      {
        type: "p",
        text: "Tell us your budget and priorities and we will suggest where to focus. Learn more about our [wedding decoration](/wedding-decoration) and [event management](/event-management) services.",
      },
    ],
    relatedServices: ["wedding-decoration", "event-management"],
  },
  {
    slug: "how-to-choose-an-event-decorator",
    title: "How to Choose the Right Event Decorator: 8 Questions to Ask",
    seoTitle: "How to Choose an Event Decorator | Gagan Events Blog",
    description:
      "Choosing a wedding or event decorator? These eight questions help you compare decorators, understand quotes and avoid surprises on the day.",
    published: "2026-12-07",
    heroImage: "feature-entrance",
    ogImage: OG_IMAGES.decor,
    readingMinutes: 6,
    body: [
      {
        type: "p",
        text: "Your decorator shapes how your event looks and feels, so it is worth comparing carefully. Whether you are planning a wedding, reception or corporate event, ask these questions before you book.",
      },
      { type: "h2", text: "1. Can I see your previous work?" },
      {
        type: "p",
        text: "Look at photos and videos of real events, not only design renders. Check whether their style matches what you have in mind. You can browse our [event themes](/events) and read [client reviews](/#testimonials).",
      },
      { type: "h2", text: "2. Have you worked at my venue or similar venues?" },
      {
        type: "p",
        text: "Experience with a venue's size, ceiling height and access rules helps avoid last-minute problems.",
      },
      { type: "h2", text: "3. What exactly is included in the quote?" },
      {
        type: "p",
        text: "Ask for a written breakdown: stage, flowers, lighting, entrance, seating, transport, installation and removal. Clear quotes make it easier to compare decorators fairly.",
      },
      { type: "h2", text: "4. Can the design be customised?" },
      {
        type: "p",
        text: "A good decorator adapts themes to your colours, traditions and budget rather than offering only fixed packages.",
      },
      { type: "h2", text: "5. Who will be on site on the day?" },
      {
        type: "p",
        text: "Know who your point of contact is during set-up and the event, and how to reach them.",
      },
      { type: "h2", text: "6. How long does set-up take?" },
      {
        type: "p",
        text: "Make sure the set-up time fits your venue's access hours and the event schedule.",
      },
      { type: "h2", text: "7. Can you also handle catering or the full event?" },
      {
        type: "p",
        text: "Working with one team for décor, [catering](/catering-services) and [event management](/event-management) reduces coordination between vendors.",
      },
      { type: "h2", text: "8. What happens if plans change?" },
      {
        type: "p",
        text: "Ask about changes to dates, guest counts or designs, and what notice is needed.",
      },
      { type: "h2", text: "Talk to us" },
      {
        type: "p",
        text: "We are happy to answer all of these questions for your event. [Contact Gagan Events](/#contact) to arrange a consultation.",
      },
    ],
    relatedServices: ["wedding-decoration", "event-management", "corporate-events"],
  },
  {
    slug: "corporate-event-planning-checklist",
    title: "Corporate Event Planning Checklist: From Brief to Event Day",
    seoTitle: "Corporate Event Planning Checklist | Gagan Events Blog",
    description:
      "A step-by-step corporate event planning checklist covering goals, budget, venue, staging, catering and the event-day run of show.",
    published: "2026-12-07",
    heroImage: "hero-corporate",
    ogImage: OG_IMAGES.corporate,
    readingMinutes: 5,
    body: [
      {
        type: "p",
        text: "Gala dinners, product launches, awards nights and conferences all succeed or fail on preparation. Use this checklist to plan your next corporate event step by step.",
      },
      { type: "h2", text: "1. Define the goal and audience" },
      {
        type: "p",
        text: "Is the event to celebrate employees, launch a product, reward partners or share information? The goal shapes the format, venue and budget.",
      },
      { type: "h2", text: "2. Set the budget and guest count" },
      {
        type: "p",
        text: "Agree on a budget range and an estimated number of guests early; almost every other decision depends on them.",
      },
      { type: "h2", text: "3. Choose the venue and date" },
      {
        type: "ul",
        items: [
          "Capacity for seated and standing guests",
          "Stage space and ceiling height for lighting and screens",
          "Parking and accessibility",
          "Access hours for set-up and removal",
        ],
      },
      { type: "h2", text: "4. Plan the stage, branding and décor" },
      {
        type: "p",
        text: "Decide where the stage, screens, branding and photo areas go. Make sure the décor supports your brand colours. See our [corporate events service](/corporate-events) for examples.",
      },
      { type: "h2", text: "5. Arrange catering" },
      {
        type: "p",
        text: "Confirm the menu, dietary needs and service style. Buffet layouts should keep queues short during breaks. Learn about our [catering services](/catering-services).",
      },
      { type: "h2", text: "6. Write the run of show" },
      {
        type: "p",
        text: "List every segment with timings: arrivals, welcome address, presentations or awards, dinner and close. Share it with speakers, hosts and vendors in advance.",
      },
      { type: "h2", text: "7. Rehearse and confirm" },
      {
        type: "p",
        text: "Check audio, lighting and presentations at the venue, and confirm timings with every vendor a few days before the event.",
      },
      {
        type: "p",
        text: "Prefer to hand it over? Our [event management](/event-management) team can plan and coordinate the event end to end.",
      },
    ],
    relatedServices: ["corporate-events", "event-management", "catering-services"],
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

export const BLOG_INDEX = {
  path: "/blog",
  title: "Wedding & Event Decoration Ideas | Gagan Events Blog",
  description:
    "Wedding stage ideas, budget decoration tips, corporate event checklists and advice on choosing a decorator, from the Gagan Events team in Vijayawada.",
  h1: "Ideas & Guides",
  intro: "Practical advice for planning weddings, receptions and corporate events, from the Gagan Events team.",
};
