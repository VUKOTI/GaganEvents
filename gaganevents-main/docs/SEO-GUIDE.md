# Gagan Events: SEO, local search & social media guide

This guide covers what the website now does for search engines, how to keep it working, and the steps that need the business owner's accounts (Google, Bing, social networks). Nothing here claims that an account exists or that Google has indexed a page; those steps are listed under [Manual actions](#11-manual-actions-needing-your-accounts).

**Contents**

1. [Audit: what was wrong](#1-audit-what-was-wrong)
2. [What the site does now](#2-what-the-site-does-now)
3. [Pages and URLs](#3-pages-and-urls)
4. [Keyword strategy](#4-keyword-strategy)
5. [Structured data](#5-structured-data)
6. [Sitemaps & robots.txt](#6-sitemaps--robotstxt)
7. [Google Search Console, Bing & Analytics](#7-google-search-console-bing--analytics)
8. [Local SEO & Google Business Profile](#8-local-seo--google-business-profile)
9. [Social media profiles](#9-social-media-profiles)
10. [Social media content system](#10-social-media-content-system)
11. [Manual actions needing your accounts](#11-manual-actions-needing-your-accounts)
12. [Maintaining SEO (for developers)](#12-maintaining-seo-for-developers)

---

## 1. Audit: what was wrong

| Problem found | Impact | Fixed by |
| --- | --- | --- |
| Canonical URL pointed to `www.gaganevents.com` and `og:url` to `rentals.gaganevents.com`, while the site runs on `gagan-events.vercel.app` | Google was told the real page lives on another site, so it could skip indexing this one | Canonical and social URLs are generated from `SITE_URL` for every page |
| Every URL served the same `<head>` (one title and description for the whole site) | Pages competed with each other; social shares of any page showed the homepage | Unique title, description, canonical, Open Graph and Twitter tags per page |
| React app with an empty `<div id="root">` | Crawlers that don't run JavaScript (WhatsApp, Facebook, LinkedIn, X, many AI and SEO bots) saw a blank page | Each public page is prerendered at build time with its real content |
| No pages for individual services | Nothing to rank for "wedding decoration Vijayawada", "corporate event management", etc. | 7 service landing pages + a services hub |
| No sitemap; robots.txt without a `Sitemap:` line | Slower discovery of pages and events | Sitemap index with static pages + an auto-updating events sitemap |
| Unknown URLs returned HTTP 200 with a "not found" message ("soft 404s") | Wasted crawl budget, junk URLs in the index | Real HTTP 404 for unknown URLs; `noindex` on not-found pages |
| No structured data | No eligibility for rich results / local knowledge panel signals | LocalBusiness, WebSite, Service, FAQPage, BreadcrumbList, BlogPosting JSON-LD |
| Most images had empty `alt` text | Invisible to Google Images | Descriptive alt text on event, category, service and gallery images |
| Bundled photos were large JPEGs (one was 1.46 MB) | Slow mobile loading (Core Web Vitals) | Converted to WebP: 4.8 MB → 2.8 MB total (that photo: 98 KB) |
| One 572 kB JavaScript file; render-blocking font CSS | Slower first load | Vendor chunks (cached across deploys), lazy-loaded event pages, non-blocking fonts |
| Meta `keywords` tag | Ignored by Google and Bing | Removed |
| `/themes` redirect only in JavaScript | Old links passed no ranking signals | Permanent (301) redirect on the server |

Already good before this work: Cloudinary images use automatic WebP/AVIF and compression, the admin panel was excluded from search, pages are responsive, and the HTML uses landmarks and headings correctly.

## 2. What the site does now

- **Per-page metadata.** Every public page has its own title (≤ 65 characters), meta description (≤ 160), canonical URL, Open Graph and Twitter card tags. Event pages take theirs from the event's data in the admin panel.
- **Prerendering.** At build time each static page (home, services, blog, events list) is written to its own HTML file with its content as plain HTML. The interactive app replaces it once loaded. Both show the same text, from the same data files.
- **Social previews.** Sharing any page on WhatsApp, Facebook, LinkedIn or X shows a 1200×630 photo, title and description.
- **Auto-updating sitemap.** Publishing, editing or unpublishing an event in the admin panel updates `/sitemap-events.xml` automatically (cached for at most an hour).
- **Real 404s**, permanent redirects for old URLs, and no duplicate URLs: filtered event lists (`/events?category=wedding`) point their canonical to `/events`, and trailing slashes redirect.
- **Analytics hooks.** GA4 loads only when configured, records page views on every in-app navigation and a `generate_lead` event whenever someone taps a phone number, e-mail or WhatsApp link.

## 3. Pages and URLs

| URL | Page | Target searches |
| --- | --- | --- |
| `/` | Home | Gagan Events, wedding decorators Vijayawada, event planners Vijayawada |
| `/services` | All services | event decoration services Vijayawada |
| `/wedding-decoration` | Wedding & marriage decoration | wedding decoration Vijayawada, marriage decoration, mandap decoration, wedding stage decoration |
| `/reception-decoration` | Reception decoration | reception decoration, reception stage decoration |
| `/sangeet-decoration` | Sangeet night décor | sangeet decoration, sangeet stage setup |
| `/destination-weddings` | Destination weddings | destination wedding planners, beach wedding decoration |
| `/corporate-events` | Corporate events | corporate event management Vijayawada, product launch, awards night |
| `/catering-services` | Catering & buffet | wedding catering Vijayawada, buffet display |
| `/event-management` | End-to-end management | event planners Vijayawada, wedding planners near me |
| `/events`, `/events/<theme>` | Theme gallery (from the database) | themed wedding décor ideas |
| `/blog`, `/blog/<article>` | Guides | wedding stage decoration ideas, budget marriage decoration, how to choose an event decorator, corporate event checklist |

**Not created, on purpose:**

- **Birthday, engagement, haldi, mehendi and anniversary decoration.** The site doesn't currently say Gagan Events offers these, so pages would be misleading. If the business does offer them, confirm it and a developer adds one entry to `src/seo/services.ts` (see [section 12](#12-maintaining-seo-for-developers)).
- **A separate `/marriage-decoration` page.** It is the same service as wedding decoration; two near-identical pages would compete as duplicate content. The wedding page targets both phrases.

## 4. Keyword strategy

**Location.** The verified address is Prasadampadu, Vijayawada, and the site says the business serves Andhra Pradesh & Telangana. Pages use "Vijayawada" as the primary city and "Andhra Pradesh & Telangana" as the service area. Don't add other city names to pages unless the business genuinely works there regularly; when it does, a short section on the relevant service page (with a real project from that city) is better than separate city pages with copied text.

**Keyword groups and where they live:**

| Intent | Keywords (examples) | Page |
| --- | --- | --- |
| Hire a wedding decorator | wedding decorators in Vijayawada, marriage decoration, wedding stage decoration, mandap decoration, floral decoration for wedding | `/wedding-decoration` |
| Reception | reception decoration, reception stage decoration Vijayawada | `/reception-decoration` |
| Pre-wedding | sangeet decoration, sangeet night setup | `/sangeet-decoration` |
| Planner | wedding planners Vijayawada, event planners near me, event management company Vijayawada | `/event-management`, `/` |
| Corporate | corporate event management Vijayawada, product launch event, awards ceremony decoration | `/corporate-events` |
| Food | wedding catering Vijayawada, buffet catering | `/catering-services` |
| Research (blog) | wedding stage decoration ideas, low budget marriage decoration ideas, how to choose an event decorator | `/blog/...` |

**"Near me" searches** are decided mostly by the Google Business Profile (distance, relevance, reviews), not by the words "near me" on the website. Section 8 covers this.

**Rules:** one main topic per page; write for people first; no keyword lists, hidden text or copied city pages. Google penalises these.

**Telugu:** many local searches are in Telugu. Adding Telugu versions of the key service pages later (with `hreflang`) is a good next step once someone can write and check the Telugu text.

## 5. Structured data

Generated as JSON-LD in each page's `<head>` (`src/seo/schema.ts`):

| Type | Where | Notes |
| --- | --- | --- |
| `LocalBusiness` | Home, services | Name, address, phones, e-mail, logo, areas served. Opening hours, map coordinates and social profiles are **left out until confirmed** |
| `WebSite` | Home | |
| `Service` | Each service page | Linked to the business as provider |
| `FAQPage` | Service pages | Valid markup. Google currently shows FAQ rich results only for government and health sites, but the questions still help search and AI answers |
| `BreadcrumbList` | All inner pages | Shows the page path in search results |
| `BlogPosting` | Blog articles | |

**Deliberately not added:**

- **Review / AggregateRating stars for the business.** Google does not show stars for reviews a business publishes about itself, and the site's guest ratings rate decoration themes rather than the business. Real review stars come from the Google Business Profile (section 8).
- **Event schema.** The site's "events" are decoration themes, not public events with a date and venue, so they aren't eligible.

Check any page with Google's [Rich Results Test](https://search.google.com/test/rich-results) and the [Schema Markup Validator](https://validator.schema.org/).

## 6. Sitemaps & robots.txt

| File | Contents | Updated |
| --- | --- | --- |
| `/robots.txt` | Allows everything except `/admin`; points to the sitemap | Each deploy |
| `/sitemap.xml` | Index of the two sitemaps below | Each deploy |
| `/sitemap-pages.xml` | Home, services, events list, blog | Each deploy |
| `/sitemap-events.xml` | Every **published** event, with images from Cloudinary | Automatically, from the database |

`/api` is not blocked in robots.txt on purpose: Google fetches it while rendering event pages. API responses carry `X-Robots-Tag: noindex` instead, so they never appear in results. The admin panel is blocked in robots.txt and sends `noindex, nofollow`.

## 7. Google Search Console, Bing & Analytics

### Before you start

1. Decide the final address. If `www.gaganevents.com` will host this site, connect it in Vercel (**Settings → Domains**, redirect the bare domain to `www`), then set `SITE_URL=https://www.gaganevents.com` in **Settings → Environment Variables** and redeploy. Until then, everything uses `https://gagan-events.vercel.app`.
2. After deploying, open `/sitemap.xml`, `/sitemap-events.xml` and `/robots.txt` on the live site to confirm they load.

### Google Search Console (needs your Google account)

1. Go to [search.google.com/search-console](https://search.google.com/search-console) → **Add property**.
2. **Domain property** (recommended, once you own the domain): enter `gaganevents.com` and add the TXT record it shows at your DNS provider. This covers `www`, the bare domain and all subdomains.
   **URL-prefix property** (for `https://gagan-events.vercel.app/`): choose **HTML tag**, copy only the `content` value, set it as `GOOGLE_SITE_VERIFICATION` in Vercel and redeploy, then click **Verify**. (The site already contains one Google verification tag from before; keep it if it belongs to your existing property.)
3. **Sitemaps** → submit `sitemap.xml`. Status should become "Success" within a day or two.
4. **URL Inspection** → paste the homepage and each service page URL → **Test live URL** (check the rendered page shows content) → **Request indexing**. Do this for important new pages; don't repeat it daily.
5. Watch **Performance → Search results**: impressions (how often you appear), clicks, average position and the queries people used. Filter by page to see each service page. Expect weeks to months for new pages to rank; check monthly.
6. Watch **Pages** (indexing) for errors, and **Core Web Vitals** for speed issues on mobile.

Only treat a page as indexed when Search Console says **"URL is on Google"**.

### Bing Webmaster Tools

1. Go to [bing.com/webmasters](https://www.bing.com/webmasters) → **Import from Google Search Console** (fastest), or add the site manually.
2. If verifying manually with the meta tag, set the code as `BING_SITE_VERIFICATION` in Vercel and redeploy.
3. Submit `https://<your-domain>/sitemap.xml`. Bing also powers several AI assistants' web results.

### Google Analytics 4

1. [analytics.google.com](https://analytics.google.com) → **Admin → Create property** (time zone India, currency INR) → **Web data stream** with your site URL.
2. Copy the **Measurement ID** (`G-XXXXXXXXXX`), set it as `VITE_GA_MEASUREMENT_ID` in Vercel and redeploy. Analytics stays off until this is set.
3. **Admin → Events**: after the first enquiry clicks arrive (up to 24 hours), mark `generate_lead` as a **key event** (conversion). Its `method` parameter says whether it was a phone, e-mail or WhatsApp tap.
4. **Admin → Product links → Search Console** to see search queries inside GA4.
5. Useful reports: **Acquisition → Traffic acquisition** (filter "Organic Search"), **Engagement → Pages and screens**, **Key events**.

Google Tag Manager isn't needed: GA4 is built in. If marketing later adds Meta Pixel or Google Ads tags, GTM becomes worthwhile.

## 8. Local SEO & Google Business Profile

For "decorators near me" and Google Maps, the **Google Business Profile** matters more than the website.

### Verified business information (from the website)

| Field | Value |
| --- | --- |
| Name | Gagan Events |
| Address | Jammichettu Road, Near ANR Towers, Prasadampadu, Vijayawada, Andhra Pradesh |
| Phones | +91 98484 42233, +91 73064 42233 |
| E-mail | gaganevents.vja@gmail.com |
| Service area | Andhra Pradesh & Telangana (as stated on the site) |
| Experience | "Over a decade" (as stated on the site) |
| Related business | Gagan Rentals (rentals.gaganevents.com); the footer says "By Gagan Supply" |

### Missing information (please confirm)

- Opening hours (including Sunday)
- PIN code and exact map pin location
- Whether customers visit the office, or the business only travels to venues
- Founding year
- Which phone number is on WhatsApp Business
- Whether birthday, engagement, haldi, mehendi or anniversary decoration is offered
- Specific cities and districts served regularly
- Official social media profile URLs
- The final website domain

### Profile set-up

1. [business.google.com](https://business.google.com) → create or claim **Gagan Events**. Use exactly the same name, address and phone as the website (consistent "NAP"); don't add keywords to the business name, which breaks Google's rules.
2. **Primary category:** *Event planner*. **Additional:** *Wedding planner*, *Party planner*, *Caterer* (only if catering is offered directly), *Event management company*, *Decor supplier* or *Florist* only if they truly apply.
3. **Service area:** add the cities and districts you actually serve. Show the address if customers can visit the office; hide it if not.
4. **Services:** add each service page's name with a one-line description and its website link (e.g. Wedding decoration → `/wedding-decoration`).
5. **Description (750 characters max), suggested:**
   > Gagan Events is a wedding and event decoration and management company in Vijayawada, serving Andhra Pradesh and Telangana. We design and build wedding mandaps and stages, reception and sangeet décor, floral and lighting work, and entrances, and we offer catering and buffet displays and end-to-end event management. We also plan corporate events including gala dinners, product launches, awards ceremonies and conferences. With over a decade of experience, our team handles every detail from design to set-up. Call us or visit our website to explore themes and plan your celebration.
6. **Photos:** logo, cover photo, and at least 10 real photos of your own work (stages, mandaps, entrances, corporate set-ups, the team at work). Add new photos after every event. Real photos only: no stock images.
7. **Website button:** the homepage; add UTM tags so GA4 can tell profile visits apart: `https://<domain>/?utm_source=google&utm_medium=organic&utm_campaign=gbp`.
8. **Posts:** a short post with a photo every week or two (a recent event, a new theme, a blog article).
9. **Q&A:** add the common questions from the service pages' FAQs with your answers.

### Genuine reviews

- Ask every happy client personally, soon after the event, with the direct review link (Business Profile → **Ask for reviews**). Share it by WhatsApp with a short thank-you.
- Reply to every review, positive or negative, politely and specifically.
- **Never** buy reviews, write them yourself, review-swap, or offer discounts in exchange for reviews. Google removes them and can suspend the profile.
- With the client's permission, add their words as a testimonial in the admin panel (**Testimonials**); they appear on the site.

### Citations

List the business with identical name, address and phone on: Justdial, Sulekha, IndiaMART (if relevant), WedMeGood, WeddingWire India, Bing Places, Apple Business Connect, and Facebook. Consistency across these listings strengthens local rankings.

## 9. Social media profiles

Use the same name, logo, colours (charcoal and gold), description and website link everywhere. Check username availability before deciding. Suggested order: `gaganevents`, then `gaganevents.vja`, then `gaganeventsvijayawada`.

**Logo:** the circular gold logo, at least 400×400 px with space around it, so it isn't cut off in circular crops.

| Platform | Profile name | Bio / about | Link | Cover image |
| --- | --- | --- | --- | --- |
| **Instagram Business** | Gagan Events \| Wedding Decor Vijayawada | `Wedding & event décor · Vijayawada` / `Mandaps · Stages · Florals · Corporate events` / `Serving AP & Telangana` / `📞 +91 98484 42233` | Website homepage (or a links page with service links) | Pinned highlights: Weddings, Receptions, Sangeet, Corporate, Reviews |
| **Facebook Page** | Gagan Events | Use the Business Profile description (section 8). Category: Event Planner. Add address, phones, e-mail, website, hours | Website | 1640×624 px, a wide stage or mandap photo, important content centred |
| **YouTube** | Gagan Events – Wedding & Event Decoration | "Wedding, reception, sangeet and corporate event décor by Gagan Events, Vijayawada. Set-up timelapses, full venue walkthroughs and decoration ideas. Plan your event: <website>" | Website + Instagram | 2560×1440 px banner, text inside the central 1546×423 px safe area |
| **Pinterest Business** | Gagan Events – Wedding Decor Ideas | "Wedding stage, mandap, floral and reception decoration ideas from real events by Gagan Events, Vijayawada." Claim the website domain | Website | Boards: Wedding Stage Decoration, Mandap Decoration, Reception Decor, Sangeet Decor, Wedding Entrance Ideas, Corporate Event Decor |
| **LinkedIn Page** | Gagan Events | "Gagan Events plans and designs corporate events in Vijayawada and across Andhra Pradesh & Telangana: gala dinners, product launches, awards ceremonies and conferences, alongside wedding décor and catering." Industry: Events Services | `/corporate-events` | 1128×191 px, corporate stage photo |
| **WhatsApp Business** | Gagan Events | Description: "Wedding & event decoration, catering and event management, Vijayawada." Category: Event Planning Service. Add address, hours, e-mail, website | Website | Catalog: one item per service with a photo and its page link. Greeting message, away message, quick replies for "pricing", "availability", "location" |

After creating profiles, add the Instagram, YouTube and Facebook links in the admin panel (**Homepage → Contact**) so they appear in the site footer, and ask a developer to add every official profile URL (including Pinterest and LinkedIn) to `BUSINESS.sameAs` in `src/seo/site.ts` so Google connects them to the business.

**Content categories (all platforms):** real event showcases · set-up and before/after · theme ideas · client testimonials (with permission) · behind the scenes · tips from the blog · corporate work (LinkedIn first).

**Posting rhythm (sustainable for a small team):** Instagram 3–4 posts/reels a week + stories on event days; Facebook 2–3 a week (reuse Instagram); YouTube 2 Shorts a week + one longer walkthrough a month; Pinterest 5–10 pins a week (each photo from an event can become a pin linking to its service page); LinkedIn 1–2 a week (corporate events, team, milestones); WhatsApp Business status on event days.

## 10. Social media content system

Replace the `[brackets]`. Mention the city and the type of event naturally; don't repeat keywords.

**Instagram caption**

```
[One-line hook: what makes this décor special]

[2–3 sentences: the couple's/client's idea, the colours, one detail you're proud of.]

Venue: [venue], [city]
Décor & styling: Gagan Events

Planning a [wedding/reception/sangeet] in [city]? DM us or call +91 98484 42233.
🔗 More themes: link in bio

#GaganEvents #VijayawadaWeddings #[City]Weddings #WeddingDecor #[MandapDecor/StageDecor/ReceptionDecor] #TeluguWedding #AndhraWeddings #WeddingDecorators
```

**Reel description**

```
[Set-up timelapse / before → after] of a [theme] [wedding stage / mandap / reception] in [city] ✨
[One sentence on the design.]
Save this for your wedding ideas 📌
#GaganEvents #WeddingDecor #[City]Weddings #WeddingReels #MandapDecor
```

**YouTube**

- Title (≤ 70 characters): `[Theme] Wedding Stage Decoration in [City] | Gagan Events`
- Description:

```
[2–3 sentences: what the video shows, the theme, the venue type.]

Chapters:
0:00 [Entrance]
0:30 [Stage / mandap]
1:15 [Dining & lighting]

Plan your wedding décor with Gagan Events, Vijayawada (serving Andhra Pradesh & Telangana):
🌐 <website>/wedding-decoration
📞 +91 98484 42233

#WeddingDecoration #[City]Wedding #GaganEvents
```

**Pinterest pin**

- Title: `[Colour/theme] Wedding Stage Decoration Idea`
- Description: `[One-sentence description of the design]. Wedding décor by Gagan Events, Vijayawada. See more mandap and stage ideas on our website.`
- Link: the matching service page (e.g. `/wedding-decoration`), not the homepage.

**Facebook post**

```
[Hook sentence.] We styled this [event type] at [venue], [city], with [2–3 details].
[Short thank-you to the client, if they agree.]
Planning an event? Call +91 98484 42233 or see our themes: <website>/events
```

**Hashtag sets** (pick 5–10 relevant ones per post, not all):

- Local: `#Vijayawada #VijayawadaWeddings #VijayawadaEvents #AndhraWeddings #TeluguWedding #HyderabadWeddings` (only where the event was)
- Décor: `#WeddingDecor #MandapDecor #WeddingStageDecor #ReceptionDecor #FloralDecor #WeddingLighting #EntranceDecor`
- Occasion: `#SangeetNight #ReceptionNight #DestinationWedding #CorporateEvents #ProductLaunch #AwardsNight`
- Brand: `#GaganEvents`

**Content ideas list:** wedding décor reels · before-and-after transformations · 30-second set-up timelapses · client testimonial clips · "3 stage ideas for a small venue" · colour-palette carousels · behind the scenes with the team · trending themes of the season · corporate stage reveals.

Always get the client's permission before posting photos of their family or event.

## 11. Manual actions needing your accounts

These can't be done from the code; nothing below has been done yet.

| # | Action | Where |
| --- | --- | --- |
| 1 | Add `MONGODB_URI` (and Cloudinary keys, `CRON_SECRET`) and redeploy, or the API stays offline | Vercel → Settings → Environment Variables |
| 2 | Decide the domain; connect it and set `SITE_URL` | Vercel → Domains |
| 3 | Verify the site and submit `sitemap.xml` | Google Search Console, Bing Webmaster Tools |
| 4 | Create GA4 and set `VITE_GA_MEASUREMENT_ID`; mark `generate_lead` as a key event | Google Analytics |
| 5 | Create or claim and complete the Business Profile; start asking for reviews | Google Business Profile |
| 6 | Create or update social profiles; add their links in the admin panel | Each platform; admin → Homepage |
| 7 | Confirm the missing business facts (section 8), then add them to the site | Reply to the developer |
| 8 | Confirm any extra services (birthday, engagement, haldi, mehendi, anniversary) | Reply to the developer |
| 9 | Add real event photos to events and categories in the admin panel (uploaded photos also go into the image sitemap) | Admin panel |
| 10 | Review the service and blog text for accuracy before promoting it | `src/seo/services.ts`, `src/seo/blog.ts` |

## 12. Maintaining SEO (for developers)

**Where things live:**

| File | Purpose |
| --- | --- |
| `src/seo/site.ts` | Business facts, default title/description, social images, `sameAs` |
| `src/seo/services.ts` | Service pages (content, FAQs, metadata) |
| `src/seo/blog.ts` | Blog articles |
| `src/seo/pages.ts` | Metadata for every page type |
| `src/seo/schema.ts` | JSON-LD builders |
| `src/seo/head.ts` | Metadata → `<head>` tags (shared by the browser and the build) |
| `src/seo/prerender.ts` | Build-time HTML pages, sitemaps, robots.txt |
| `src/seo/useSeo.ts` | Applies metadata in the browser |
| `vite.config.ts` | Runs the prerenderer after the build |
| `server/src/routes/sitemap.js` | `/sitemap-events.xml` from the database |
| `vercel.json` | Clean URLs, 404s, redirects, rewrites, headers |
| `src/lib/analytics.ts` | GA4 page views and lead events |

**Add a service:** add an object to `SERVICES` in `src/seo/services.ts` (slug, title ≤ 60 characters, description ≤ 160, intro, offerings, FAQs, related services, a bundled `heroImage` key and an `ogImage`). The route, navigation, footer, services hub, sitemap, prerendered page and JSON-LD are generated from it.

**Add a blog post:** add an object to `BLOG_POSTS` in `src/seo/blog.ts`. Links use `[text](/path)`.

**Tests guard the basics** (`npm test`): unique titles and descriptions, length limits, valid JSON-LD, no broken internal links in service or blog content (checked against real routes and event slugs), sitemap contents, robots rules, and that the shared app shell never carries `noindex`. **Don't** add `noindex` to `spa.html` or `index.html`: Google skips rendering pages whose initial HTML says `noindex`.

**Social preview images** are 1200×630 JPEGs in `public/og/`. New photos for `src/assets` should be WebP (about 1600 px wide, quality ~78).
