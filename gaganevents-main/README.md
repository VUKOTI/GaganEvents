# Gagan Events

Event discovery website for Gagan Events: wedding and corporate event themes, client testimonials and live guest ratings. It includes a secure admin panel at `/admin` for managing all of this content without editing code.

**One project, one deploy.** The website and the API live in this folder and deploy together to **Vercel**:

| Part | Stack | Location | On Vercel |
| --- | --- | --- | --- |
| Website + admin panel | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query | `src/` | Static files |
| API | Node.js, Express 5, Mongoose 8, Zod | `server/` | One Vercel Function (`api/index.js`) |
| Database | MongoDB (local, or Atlas in production) | — | — |
| Images | Cloudinary | — | — |

Events, categories, testimonials, ratings and homepage text all come from MongoDB through the API. The website has no built-in sample data. If the API or database is unavailable, it shows an error with a retry button instead of placeholder content.

---

## Prerequisites

- **Node.js 20+** (tested with 22) and npm
- **MongoDB 6+**. Either a local install ([Community Server](https://www.mongodb.com/try/download/community)) or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster. With Docker you can run `docker run -d -p 27017:27017 --name gagan-mongo mongo:7`

## Quick start (local development)

Run everything from this folder:

```bash
npm install
cp server/.env.example server/.env    # PowerShell: Copy-Item server/.env.example server/.env
#   then edit MONGODB_URI in server/.env if you are not using local MongoDB
npm run admin:create -- --email you@example.com --name "Your Name"   # first admin (see "Admin access")
npm run dev:all                       # API on :5000 + website on :8080
```

- **Website:** http://localhost:8080
- **Admin panel:** http://localhost:8080/admin
- **Output:** labelled `[api]` and `[web]`. `Ctrl + C` stops both.

In development, the Vite dev server forwards `/api` and `/socket.io` to the API (see `vite.config.ts`), so the browser talks to a single address.

> **Live updates** use Socket.IO locally (instant). The Vercel build polls `/api/updates` every 10 seconds instead, because serverless functions can't hold open connections. See [Live updates](#live-updates).

## Admin access

### Create the first admin

There is **no public sign-up page and no built-in username or password**. Admin accounts are created from the command line on a machine that can reach the database:

```bash
npm run admin:create -- --email you@example.com --name "Your Name"
# optional: --role editor   (default is admin)
```

You are asked for the password in a hidden prompt (at least 12 characters). The password is never accepted as a command-line argument, so it doesn't end up in your shell history. For automated setups, you can pass it in the `ADMIN_PASSWORD` environment variable instead.

**Forgot your password?** Reset it from the same command line. This also signs the account out everywhere and unlocks it:

```bash
npm run admin:create -- --email you@example.com --reset-password
```

After the first admin exists, add everyone else from **Team** in the admin panel. For the live site, see [step 4 of the deploy guide](#4-create-your-admin-on-the-live-database).

### Roles

| Role | Can do |
| --- | --- |
| `admin` | Everything below, plus manage team members (add, change role, deactivate, reset passwords) |
| `editor` | Events, categories, testimonials, rating moderation, homepage content, media, own password |

Safeguards:

- You can't demote or deactivate yourself.
- The last active admin can't be removed.
- Deactivating someone signs them out immediately.

### What the panel does

| Section | Features |
| --- | --- |
| **Dashboard** | Event, category and testimonial counts; average rating; pending-review alert; recent ratings with one-click approve or hide; top-rated events; events by category. Updates live. |
| **Events** | Search, filter (category, status, featured) and sort. Publish or unpublish and feature or unfeature with one click. Create and edit every field: hero, overview, feature sections, gallery, highlights, timeline, budget and YouTube link. Delete (also removes the event's ratings and unlinks its testimonials). New events start as drafts. Unsaved edits are never overwritten by live updates. |
| **Categories** | Create, rename, describe, set a cover image and order. A category can't be deleted while events use it. Slugs are fixed after creation, so links keep working. |
| **Testimonials** | Search and filter. Add or edit, publish or hide, feature, link to an event, delete. |
| **Ratings** | Status tabs (pending, approved, hidden) with counts. Filter by event, score and comment, and search the text. Approve, hide or delete one at a time or in bulk. Turn **"Approve ratings before they're shown"** on or off. |
| **Media** | Every image uploaded to Cloudinary, with size, where it's used (linked) and a copy-URL button. Upload several at once. Delete images that nothing uses. See [Image uploads](#image-uploads-cloudinary). |
| **Homepage** | Edit hero text and image, every section heading, the about text and services (up to 6), and contact details (phones, e-mail, address, social links, footer tagline). |
| **Team** | Admins only. See [Roles](#roles). |
| **My account** | Profile and password change. Changing your password signs out your other sessions. |

Every change is saved to MongoDB through the API and appears on the public site right away. Open pages pick up rating changes and content edits without reloading (see [Live updates](#live-updates)).

### How it's secured

- **Sessions:** an `httpOnly`, `SameSite=Strict` cookie, scoped to `/api`. It is marked `Secure` in production. Only a SHA-256 hash of the session token is stored, in the `sessions` collection, and it expires automatically after `SESSION_TTL_HOURS`. Signing out deletes it on the server.
- **CSRF protection:** every request that changes data must send the per-session `X-CSRF-Token` header. The admin panel does this automatically.
- **Passwords:** hashed with scrypt and a per-user salt, and compared in constant time.
- **Brute-force protection:** sign-in attempts are rate-limited per IP (`LOGIN_RATE_LIMIT_MAX`). An account locks for 15 minutes after 5 wrong passwords. Error messages don't reveal whether an e-mail exists. Rate-limit counters are stored in MongoDB, so they hold across every Vercel function instance.
- **Server-side enforcement:** every `/api/admin/*` route checks the session and the role on the server, not only in the UI. Admin responses are sent with `Cache-Control: no-store`.
- **Not indexed:** `/admin` is excluded in `robots.txt` and marked `noindex`. The admin code is a separate bundle that only loads when someone visits `/admin`.

On Vercel, the website and API share one domain, which the `SameSite=Strict` cookie requires.

### Image uploads (Cloudinary)

Every image field in the panel (event hero, feature sections, gallery, category covers, homepage hero) has an **Upload** button and accepts drag and drop. You can still type a bundled image name (e.g. `theme-garden`) or paste any `https://` image URL.

**Set up:**

1. Create a free account at [cloudinary.com](https://cloudinary.com).
2. In the Cloudinary console, open **Settings → API Keys** and copy the cloud name, API key and API secret.
3. Add them to `server/.env` locally, and to the Vercel project's environment variables for the live site:
   ```env
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your-api-secret
   CLOUDINARY_FOLDER=gagan-events
   ```
4. Restart the API locally, or redeploy on Vercel. Locally, it logs `Image uploads: Cloudinary "…"` when uploads are on.

Without these keys, uploads are off. The panel says so, and pasted URLs and bundled images still work.

**How an upload works:** the file goes from the browser **straight to Cloudinary**, so Vercel's 4.5 MB request limit doesn't apply.

1. The API signs a single-use upload for an ID it generates and records it. The API secret never leaves the server.
2. The browser posts the file to Cloudinary with that signature, showing progress.
3. The API confirms with Cloudinary that the file exists and is at most 10 MB before the image can be used.

**Size and compression:**

- **Limit:** every image must be **10 MB or smaller**, which is Cloudinary's free-plan limit.
- **In the browser:** photos over 10 MB, or wider than 4000 px, are compressed before upload. They are scaled and re-encoded (WebP for PNGs with transparency, otherwise JPEG) until they fit, so a 40 MB photo uploads as about 9 MB. GIFs are uploaded unchanged so animations survive. HEIC photos must be exported as JPG first.
- **On Cloudinary:** each stored original is capped at 3000 px with `quality: auto:good`. Only JPG, PNG, WebP, GIF and AVIF are accepted.
- **Delivery:** the site requests Cloudinary images with `f_auto,q_auto` (and a width for cards and thumbnails), so visitors get WebP or AVIF at the right size.

**Deleting from the site deletes from Cloudinary.** An uploaded image is deleted from Cloudinary when nothing on the site uses it any more. That happens when you:

- delete the event, or delete the category it was the cover of;
- replace it with another image, or remove it from a field and save;
- delete it on the **Media** page, which only allows unused images.

If the same image is used in two places, it stays until the last one stops using it.

Only images uploaded through the panel are ever deleted. Pasted URLs, bundled images, and anything else in your Cloudinary account are never touched.

A scheduled clean-up handles everything else. It runs daily on Vercel (Vercel Cron, 3:00 AM IST) and every 6 hours when you run the API yourself. It covers:
- uploads that were never saved into a form, after 24 hours;
- uploads that never finished;
- deletions that failed because Cloudinary was unreachable. The site change itself always goes through.

### Rating moderation

By default, a guest's rating appears immediately (status `approved`). When **"Approve ratings before they're shown"** is on (in the Ratings page), new and edited ratings are saved as `pending`. The guest sees an "awaiting review" note, and the rating doesn't count toward averages until an admin approves it.

Hidden ratings stay hidden even if the guest resubmits. Averages, counts and star distributions always use **approved ratings only**.

## Configuration

### Server: `server/.env` locally, Vercel → Settings → Environment Variables in production

Every option is documented in [`server/.env.example`](server/.env.example).

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | ✅ | — | MongoDB connection string, including the database name |
| `NODE_ENV` | | `development` | `production` turns on secure cookies (with `COOKIE_SECURE=auto`) and blocks the seed script unless you pass `--force`. Vercel sets it automatically |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | | — | Turn on image uploads (set all three, or none). See [Image uploads](#image-uploads-cloudinary) |
| `CLOUDINARY_FOLDER` | | `gagan-events` | Cloudinary folder that uploads go into |
| `CRON_SECRET` | On Vercel | — | Protects the scheduled clean-up endpoint. Vercel sends it automatically with each cron run |
| `SESSION_TTL_HOURS` | | `12` | How long an admin stays signed in |
| `COOKIE_SECURE` | | `auto` | `auto` = secure cookies when `NODE_ENV=production` |
| `LOGIN_RATE_LIMIT_MAX` | | `10` | Admin sign-in attempts per IP address per 15 minutes |
| `RATING_RATE_LIMIT_MAX` / `RATING_RATE_LIMIT_WINDOW_MINUTES` | | `20` / `15` | Maximum rating submissions per IP address in each time window |
| `TRUST_PROXY` | | `1` on Vercel, else `0` | Number of proxies in front of the API, so rate limiting sees each visitor's real IP |
| `CORS_ORIGIN` | | dev: `http://localhost:8080` | Only needed if a website on **another** domain calls this API. Comma-separated `https://` origins |
| `PORT` | | `5000` | Local/self-hosted only: port for the API and Socket.IO |
| `SITE_URL` | Once you have a domain | Vercel production domain | Public address used in canonical URLs, sitemaps and social previews, e.g. `https://www.gaganevents.com`. Read by both the build and the API |

If any value is invalid, the API refuses to start and says which setting is wrong. On Vercel, this appears in the function logs.

### Website: `.env.local` (optional)

See [`.env.example`](.env.example). On Vercel, none of these are needed.

| Variable | Purpose |
| --- | --- |
| `VITE_DEV_API_PROXY` | Development only: where the dev server forwards `/api` and `/socket.io` (default `http://localhost:5000`) |
| `VITE_REALTIME` | `socket` (default) or `poll`. Builds on Vercel use `poll` automatically |
| `VITE_API_URL` | Only if the API runs on a different domain from the website. Leave empty on Vercel |
| `VITE_SOCKET_URL` | Optional: Socket.IO URL, if it differs from `VITE_API_URL` |
| `VITE_GA_MEASUREMENT_ID` | Optional: Google Analytics 4 ID (`G-XXXXXXXXXX`). Analytics loads only when this is set |
| `BING_SITE_VERIFICATION` | Optional: Bing Webmaster Tools `msvalidate.01` code, added to every page |
| `GOOGLE_SITE_VERIFICATION` | Optional: an extra Search Console HTML-tag code (the existing one stays in `index.html`) |

SEO (page titles, sitemaps, structured data, service pages and the blog) is described in [docs/SEO-GUIDE.md](docs/SEO-GUIDE.md).

## Live updates

When a visitor rates an event or an admin edits content, open pages update without reloading:

| Where | How | Delay |
| --- | --- | --- |
| Local / self-hosted (`npm run dev:all`, `npm start`) | Socket.IO push | Instant |
| Vercel | Each open page polls `GET /api/updates?since=…` every 10 s (paused in background tabs) | Up to about 10 s |

On Vercel, the API records each change in a short-lived `changeevents` collection (kept for 1 hour). The page applies the same events either way:
- `rating:updated` patches the rating numbers in place.
- `content:updated` refetches the affected lists.
- `rating:submitted` refreshes the admin moderation queue.

If a page falls too far behind, it refetches everything.

## Demo data

`server/seed/seed.js` is the only source of sample content. It writes records to MongoDB on request:

```bash
npm run seed                      # add or update sample categories, 10 events (matched by slug) and testimonials
npm run seed -- --reset           # first DELETE all events, categories, testimonials and ratings (admin accounts and homepage text are kept)
npm run seed -- --with-ratings    # also add sample ratings, marked with the clientId prefix "sample-"
```

The sample content is placeholder copy from the original prototype (`server/seed/data/*.json`). **Don't seed the live database.** Add the business's real events and genuine client testimonials through the admin panel.

On startup, the API runs small, safe migrations:

- Older ratings get the `approved` status.
- A category record is created for any category an event already uses.
- The homepage content document is created with the default text.
- Media indexes from the first version are upgraded.

## How ratings work

1. A visitor submits 1–5 stars, with an optional comment, via `POST /api/events/:slug/ratings`.
2. The rating is saved in the `ratings` collection. Each browser has an anonymous ID stored in localStorage, and there is one rating per event per ID, so submitting again updates the earlier rating. If moderation is on, it's saved as `pending`.
3. The server recalculates the event's average, count and star distribution from approved ratings. It saves the average and count on the event so lists can sort and filter by rating. A timestamp check stops an older calculation from overwriting a newer one when ratings arrive at the same time.
4. The new summary reaches open pages as `rating:updated` (see [Live updates](#live-updates)). Admin moderation (approve, hide, delete) triggers the same update. The website updates every card, ranking and detail view that shows that event.

The anonymous browser ID prevents accidental duplicates, but it is not a login. Someone determined could clear their storage and rate again. The per-IP rate limit and moderation reduce this.

`npm run ratings:recalculate` rebuilds every cached average from the `ratings` collection. Run it after editing ratings directly in the database.

## API reference

All responses are JSON. Successful responses wrap the result in `{ "data": ... }`. Errors look like this:

```json
{ "error": { "status": 400, "code": "VALIDATION_ERROR", "message": "The request contains invalid values.",
             "details": [{ "field": "score", "message": "score must be between 1 and 5" }] } }
```

Error codes:

- **400:** `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_ID`, `INVALID_UPLOAD`
- **401:** `UNAUTHENTICATED`, `INVALID_CREDENTIALS`
- **403:** `FORBIDDEN`, `CSRF_FAILED`
- **404:** `NOT_FOUND`, `ROUTE_NOT_FOUND`
- **409:** `DUPLICATE`, `CATEGORY_IN_USE`, `LAST_ADMIN`, `MEDIA_IN_USE`
- **413:** `PAYLOAD_TOO_LARGE`, `FILE_TOO_LARGE`
- **423:** `ACCOUNT_LOCKED`
- **429:** `RATE_LIMITED`
- **500:** `INTERNAL_ERROR`
- **502:** `UPLOAD_FAILED`, `DELETE_FAILED`
- **503:** `DATABASE_UNAVAILABLE`, `MEDIA_NOT_CONFIGURED`

### Public

| Method & path | Description |
| --- | --- |
| `GET /api/health` | Health check. Returns 503 when the database is disconnected |
| `GET /api/events` | List published events. Query: `q` (text search), `category`, `featured=true\|false`, `minRating` (0–5), `sort=featured\|rating\|newest\|title`, `page`, `limit` (≤ 50). Returns `{ data, meta: { page, limit, total, totalPages } }` |
| `GET /api/events/:slug` | Full event details, with a rating summary calculated live from approved ratings |
| `GET /api/events/:slug/ratings?clientId=` | Rating summary `{ average, count, distribution }`, `moderation` flag, and `yourRating` (with `visibility`: `public`, `pending` or `hidden`) |
| `POST /api/events/:slug/ratings` | Body `{ score: 1-5, comment?: string ≤ 500, clientId: string }`. Returns 201 for a new rating, 200 for an update, with the new summary |
| `GET /api/categories` | Categories that have published events, with name, event count, cover image and average rating |
| `GET /api/testimonials` | Published testimonials. Query: `event` (slug), `featured`, `limit` (≤ 50) |
| `GET /api/site/homepage` | Editable homepage text and contact details |
| `GET /api/updates?since=` | Changes since the previous poll's `now`: `{ now, reset, events: [{ id, name, payload, at }] }` |
| `GET /api/cron/media-sweep` | Scheduled clean-up. Needs `Authorization: Bearer <CRON_SECRET>` |

### Admin (`/api/admin`, needs a session; change requests also need `X-CSRF-Token`)

| Path | Methods | Notes |
| --- | --- | --- |
| `/auth/login` · `/auth/logout` · `/auth/me` · `/auth/password` | POST · POST · GET · POST | Login returns `{ user, csrfToken }` and sets the cookie |
| `/dashboard` | GET | Summary counts, top rated, recent ratings, category breakdown |
| `/events` · `/events/:id` | GET, POST · GET, PATCH, DELETE | List query: `q`, `category`, `status=published\|draft`, `featured`, `sort`, `page`, `limit` |
| `/categories` · `/categories/:id` | GET, POST · PATCH, DELETE | |
| `/testimonials` · `/testimonials/:id` | GET, POST · PATCH, DELETE | List query: `q`, `status`, `featured`, `event`, `page`, `limit` |
| `/ratings` · `/ratings/:id` · `/ratings/bulk` | GET · PATCH, DELETE · POST | List query: `q`, `status`, `event`, `score`, `withComment`. Bulk body `{ ids, action: approve\|hide\|pending\|delete }` |
| `/site/homepage` | GET, PUT | Full homepage document (validated) |
| `/media/config` · `/media` · `/media/:id` | GET · GET · DELETE | List shows where each image is used. `DELETE` returns `409 MEDIA_IN_USE` while the image is still used |
| `/media/uploads` · `/media/uploads/:id/complete` | POST · POST | Start a signed Cloudinary upload (`{ filename }` → `{ id, uploadUrl, fields }`), then confirm it (`{ publicId }`) |
| `/users` · `/users/:id` · `/users/:id/password` | GET, POST · PATCH · POST | **Admin role only** |

### Live update events

- `rating:updated`: `{ eventId, slug, rating: { average, count, distribution } }`
- `rating:submitted`: `{ slug, status }`. Lets the admin panel refresh its pending count.
- `content:updated`: `{ type: "events" | "categories" | "testimonials" | "site" }`. Visitors' browsers refetch that content.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev:all` | API (with auto-reload) + website together |
| `npm run dev` / `npm run dev:api` | Website only (port 8080, proxies the API) / API only (port 5000) |
| `npm run build` / `npm run preview` | Production build of the website / serve it locally (proxies the API) |
| `npm start` | Run the API as a normal long-running server (self-hosting instead of Vercel) |
| `npm run admin:create -- --email … --name "…" [--role editor] [--reset-password]` | Create an admin account or reset its password |
| `npm run seed` | Write demo data (see above) |
| `npm run ratings:recalculate` | Rebuild cached rating averages |
| `npm test` | Website unit tests (Vitest) |
| `npm run test:server` | API, admin, media and Vercel-function integration tests against a temporary MongoDB database, deleted afterwards. Skipped if MongoDB isn't running |
| `npm run test:all` | Both test suites |
| `npm run lint` | ESLint |

## Deploy to Vercel

The whole project deploys as **one Vercel project**:
- the website is served as static files;
- every `/api/*` request goes to one Vercel Function (`api/index.js`), which runs the Express API;
- the database is **MongoDB Atlas**, and images are on **Cloudinary**.

[`vercel.json`](vercel.json) already configures the following:
- the build;
- the API routing;
- page links such as `/admin/ratings` or `/events/garden-wedding` loading correctly when refreshed;
- caching and security headers;
- the **Mumbai** region (`bom1`), the 30-second function limit, and the daily clean-up cron.

### 1. Put the code on GitHub

The Git repository is the parent folder that contains this project. Create an empty **private** repository on GitHub, then run this from that parent folder:

```bash
git remote add origin https://github.com/<you>/gagan-events.git
git push -u origin main
```

`.env` files are git-ignored. Secrets go into the Vercel dashboard, never into Git.

### 2. Database: MongoDB Atlas

1. Create a free **M0** cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas). Choose AWS **Mumbai (ap-south-1)** so it's next to the Vercel region.
2. **Database Access:** add a database user with a long random password.
3. **Network Access:** allow `0.0.0.0/0`. Vercel functions don't have fixed IP addresses. Access is still protected by the user and password.
4. **Connect → Drivers:** copy the connection string and add the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/gagan-events?retryWrites=true&w=majority`

### 3. Create the Vercel project

1. In [Vercel](https://vercel.com), choose **Add New → Project** and import the repository.
2. Set **Root Directory** to `gaganevents-main`, the folder this README is in. Framework, build and output settings come from `vercel.json`.
3. Under **Environment Variables**, add these for Production (and Preview if you use it):

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | The Atlas string from step 2 |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From the Cloudinary console |
   | `CRON_SECRET` | A long random string. In PowerShell: `[Convert]::ToBase64String((1..32 \| ForEach-Object { Get-Random -Max 256 }))` |

   Don't set `VITE_API_URL`. The site and API share one domain.
4. **Deploy.** Then open `https://<project>.vercel.app/api/health`, which should return `{"status":"ok","database":"connected"}`.

### 4. Create your admin on the live database

Run the script from your own computer against Atlas. In PowerShell, from this folder:

```powershell
$env:MONGODB_URI = "mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/gagan-events?retryWrites=true&w=majority"
npm run admin:create -- --email you@example.com --name "Your Name"
Remove-Item Env:MONGODB_URI
```

The script asks for a password (at least 12 characters). Your local `server/.env` is not changed.

### 5. Add your domain

1. In the Vercel project, open **Settings → Domains** and add `gaganevents.com` and `www.gaganevents.com`. Let Vercel redirect one to the other.
2. At your domain provider, create the DNS records Vercel shows. That's usually an `A` record for the bare domain and a `CNAME` for `www`. HTTPS is set up automatically.
3. Set `SITE_URL` (e.g. `https://www.gaganevents.com`, the address you redirect **to**) in **Settings → Environment Variables** and redeploy, so canonical URLs and sitemaps use your domain.

### 6. Check that everything works

1. Open your domain. The homepage loads, and the "Live updates on" indicator appears.
2. Sign in at `/admin`.
3. Create a category, then an event with an uploaded photo, and **Publish** it. It appears on the public site right away.
4. Rate the event from another browser. The first page shows the new rating within about 10 seconds.

### Updating the live site

Push to GitHub with `git push`, and Vercel rebuilds and redeploys automatically. Database content isn't touched by deploys.

### Plan notes

- **Vercel Hobby (free):** enough for this site, including the once-a-day cron. Vercel's terms limit Hobby to non-commercial use, so a business site should use **Pro**.
- **Atlas M0 (free):** 512 MB storage, enough for many thousands of events and ratings.
- **Cloudinary Free:** 25 monthly credits (storage + bandwidth + transformations).

### Troubleshooting

| Problem | Fix |
| --- | --- |
| Site shows "We couldn't reach the server" | Open `/api/health`. If it says `DATABASE_UNAVAILABLE`, check `MONGODB_URI` and Atlas **Network Access** (`0.0.0.0/0`). Function errors are in Vercel → **Logs** |
| "Invalid environment configuration" in the logs | A variable is missing or wrong. The message names it. Fix it in Vercel and redeploy |
| Password in `MONGODB_URI` has `@`, `#` or `/` | URL-encode those characters (for example, `@` becomes `%40`), or choose a password without them |
| "Uploads are off" in the admin panel | The `CLOUDINARY_*` variables aren't set. Add them and redeploy |
| Admin sign-in loops back to the login page | Use the same address for the whole visit (your domain, not a mix of `*.vercel.app` and the domain) |

### Self-hosting instead (optional)

You can also run the API as a normal server on any Node host, with Socket.IO for instant live updates: `npm ci && npm run build && npm start`. Serve `dist/` and forward `/api` and `/socket.io` to the API, which runs on `PORT`.

## Project structure

```
api/index.js            Vercel Function entry: hands every /api/* request to the Express app
server/
  src/
    app.js              Express app (security headers, CORS, JSON limits, rate limits, routes, errors)
    serverless.js       the app as a Vercel Function: cached DB connection, change feed, no timers
    index.js            the app as a long-running server: HTTP + Socket.IO + clean-up timer
    config.js           checks environment variables (reads server/.env locally)
    db.js               MongoDB connection
    changeFeed.js       records changes for /api/updates (polling live updates)
    rateLimitStore.js   rate-limit counters in MongoDB (shared by all instances)
    auth/               password hashing, sessions, CSRF and role checks
    models/             Event, Category, Rating, Testimonial, SiteContent, AdminUser, Session, Media, ChangeEvent, RateLimit
    routes/             public: events (+ ratings, categories), testimonials, site
    routes/admin/       auth, dashboard, events, categories, testimonials, ratings, site, media, users
    services/ratings.js rating calculations from approved ratings
    services/media.js   signed Cloudinary uploads and deleting images nothing uses
    siteContent.js      homepage defaults + validation
    migrations.js       idempotent startup migrations
  scripts/create-admin.js
  seed/                 seed.js, recalculate-ratings.js, data/*.json (sample content)
  test/                 api, admin, media and serverless integration tests
src/
  lib/api.ts            typed API client and ApiError
  lib/realtime.ts       live updates: Socket.IO locally, polling on Vercel
  lib/images.ts         bundled images + Cloudinary delivery optimisation
  hooks/useEventsApi.ts data hooks and live updates
  components/           EventCard, RatingPanel, RatingStars, LiveIndicator, QueryStates, TestimonialSlider, Navbar, Footer, …
  pages/                Index (home), Events (search/filter), EventDetail, NotFound
  admin/                admin panel (lazy-loaded at /admin)
    AdminApp.tsx  AdminLayout.tsx  AdminAuth.tsx  adminApi.ts  ui.tsx  helpers.ts  mediaUpload.ts
    pages/              Login, Dashboard, Events, EventEditor, Categories, Testimonials, Ratings, Media, Homepage, Team, Account
vercel.json             Vercel build, routing, function, cron and header settings
```

Old URLs still work: `/themes` redirects to `/events`, and `/theme/:id` redirects to `/events/:slug`.
