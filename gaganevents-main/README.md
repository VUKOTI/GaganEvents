# Gagan Events

Event discovery website for Gagan Events: wedding and corporate event themes, client testimonials and live guest ratings. It includes a secure admin panel at `/admin` for managing all of this content without editing code.

| Part | Stack | Location |
| --- | --- | --- |
| Frontend (public site + admin panel) | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Socket.IO client | this folder (`src/`) |
| Backend | Node.js, Express 5, Mongoose 8, Socket.IO, Zod | `../server/` (next to this folder) |
| Database | MongoDB (local or Atlas) | — |

```
gaganevents-main/        ← parent folder
├── gaganevents-main/    ← frontend (this README)
└── server/              ← backend API
```

Events, categories, testimonials, ratings and homepage text all come from MongoDB through the API. The frontend has no built-in sample data. If the API or database is unavailable, it shows an error with a retry button instead of placeholder content.

---

## Prerequisites

- **Node.js 20+** (tested with 22) and npm
- **MongoDB 6+**. Either a local install ([Community Server](https://www.mongodb.com/try/download/community)) or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster. With Docker you can run `docker run -d -p 27017:27017 --name gagan-mongo mongo:7`

## Quick start (local development)

```bash
# 1. Backend
cd ../server
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
#    then edit MONGODB_URI in .env if you are not using local MongoDB
npm install
npm run seed                  # optional: sample categories, events + testimonials (see "Demo data")
npm run admin:create -- --email you@example.com --name "Your Name"   # first admin (see "Admin access")
npm run dev                   # API + Socket.IO on http://localhost:5000

# 2. Frontend (in a second terminal, from this folder)
npm install
npm run dev                   # http://localhost:8080
```

**Or start both with one command** from this folder: `npm run dev:all`. Output is labelled `[api]` and `[web]`, and `Ctrl + C` stops both.

Open http://localhost:8080 for the website and http://localhost:8080/admin for the admin panel. In development, the Vite dev server forwards `/api` and `/socket.io` to the backend (see `vite.config.ts`). The browser therefore talks to a single address, and you don't need any CORS setup.

## Admin access

### Create the first admin

There is **no public sign-up page and no built-in username or password**. Admin accounts are created from the command line on the machine that can reach the database:

```bash
cd ../server
npm run admin:create -- --email you@example.com --name "Your Name"
# optional: --role editor   (default is admin)
```

You are asked for the password in a hidden prompt (at least 12 characters). The password is never accepted as a command-line argument, so it doesn't end up in your shell history. For automated setups, you can pass it in the `ADMIN_PASSWORD` environment variable instead.

From this folder, `npm run admin:create -- --email … --name "…"` does the same thing.

**Forgot your password?** Reset it from the same command line. This also signs the account out everywhere and unlocks it:

```bash
npm run admin:create -- --email you@example.com --reset-password
```

After the first admin exists, add everyone else from **Team** in the admin panel.

### Roles

| Role | Can do |
| --- | --- |
| `admin` | Everything below, plus manage team members (add, change role, deactivate, reset passwords) |
| `editor` | Events, categories, testimonials, rating moderation, homepage content, own password |

Safeguards:

- You can't demote or deactivate yourself.
- The last active admin can't be removed.
- Deactivating someone signs them out immediately.

### What the panel does

| Section | Features |
| --- | --- |
| **Dashboard** | Event, category and testimonial counts; average rating; pending-review alert; recent ratings with one-click approve or hide; top-rated events; events by category. Updates live. |
| **Events** | Search, filter (category, status, featured) and sort. Publish or unpublish and feature or unfeature with one click. Create and edit every field: hero, overview, feature sections, gallery, highlights, timeline, budget and YouTube link. Delete (also removes the event's ratings and unlinks its testimonials). New events start as drafts. |
| **Categories** | Create, rename, describe, set a cover image and order. A category can't be deleted while events use it. Slugs are fixed after creation, so links keep working. |
| **Testimonials** | Search and filter. Add or edit, publish or hide, feature, link to an event, delete. |
| **Ratings** | Status tabs (pending, approved, hidden) with counts. Filter by event, score and comment, and search the text. Approve, hide or delete one at a time or in bulk. Turn **"Approve ratings before they're shown"** on or off. |
| **Media** | Every image uploaded to Cloudinary, with size, where it's used (linked) and a copy-URL button. Upload several at once. Delete images that nothing uses. See [Image uploads](#image-uploads-cloudinary). |
| **Homepage** | Edit hero text and image, every section heading, the about text and services (up to 6), and contact details (phones, e-mail, address, social links, footer tagline). |
| **Team** | Admins only. See [Roles](#roles). |
| **My account** | Profile and password change. Changing your password signs out your other sessions. |

Every change is saved to MongoDB through the API and appears on the public site right away. Rating changes, and edits to content and homepage text, are pushed to open browsers over Socket.IO, so visitors see them without reloading.

### How it's secured

- **Sessions:** an `httpOnly`, `SameSite=Strict` cookie, scoped to `/api`. It is marked `Secure` in production. Only a SHA-256 hash of the session token is stored, in the `sessions` collection, and it expires automatically after `SESSION_TTL_HOURS`. Signing out deletes it on the server.
- **CSRF protection:** every request that changes data must send the per-session `X-CSRF-Token` header. The admin panel does this automatically.
- **Passwords:** hashed with scrypt and a per-user salt, and compared in constant time.
- **Brute-force protection:** sign-in attempts are rate-limited per IP (`LOGIN_RATE_LIMIT_MAX`). An account locks for 15 minutes after 5 wrong passwords. Error messages don't reveal whether an e-mail exists.
- **Server-side enforcement:** every `/api/admin/*` route checks the session and the role on the server, not only in the UI. Admin responses are sent with `Cache-Control: no-store`.
- **Not indexed:** `/admin` is excluded in `robots.txt` and marked `noindex`. The admin code is a separate bundle that only loads when someone visits `/admin`.

> **Deployment note:** the session cookie is `SameSite=Strict`, so the admin panel needs the website and API on the **same site**. That means the same domain via a reverse proxy, or subdomains of one domain such as `www.example.com` + `api.example.com`. Serve both over HTTPS.

### Image uploads (Cloudinary)

Every image field in the panel (event hero, feature sections, gallery, category covers, homepage hero) has an **Upload** button and accepts drag and drop. You can still type a bundled image name (e.g. `theme-garden`) or paste any `https://` image URL.

**Set up:**

1. Create a free account at [cloudinary.com](https://cloudinary.com).
2. In the Cloudinary console, open **Settings → API Keys** and copy the cloud name, API key and API secret.
3. Add them to `../server/.env`:
   ```env
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=your-api-secret
   CLOUDINARY_FOLDER=gagan-events
   ```
4. Restart the API. It logs `Image uploads: Cloudinary "…"` when uploads are on.

Without these keys, uploads are off. The panel says so, and pasted URLs and bundled images still work.

**Size and compression:**

- **Limit:** every upload must be **10 MB or smaller**, which is Cloudinary's free-plan limit. The server enforces this.
- **In the browser:** photos over 10 MB, or wider than 4000 px, are compressed before upload. They are scaled and re-encoded (WebP for PNGs with transparency, otherwise JPEG) until they fit, so a 40 MB photo uploads as about 9 MB. GIFs are uploaded unchanged so animations survive. HEIC photos must be exported as JPG first.
- **On Cloudinary:** each stored original is capped at 3000 px with `quality: auto:good`.
- **Delivery:** the site requests Cloudinary images with `f_auto,q_auto` (and a width for cards and thumbnails), so visitors get WebP or AVIF at the right size.
- **Accepted types:** JPG, PNG, WebP, GIF and AVIF. The server checks the file's actual bytes, not just its name.

**Deleting from the site deletes from Cloudinary.** An uploaded image is deleted from Cloudinary when nothing on the site uses it any more. That happens when you:

- delete the event, or delete the category it was the cover of;
- replace it with another image, or remove it from a field and save;
- delete it on the **Media** page, which only allows unused images.

If the same image is used in two places, it stays until the last one stops using it.

Images that were not uploaded through the panel are never deleted from Cloudinary. That includes pasted URLs, bundled images, and anything else in your Cloudinary account.

If you upload an image but never save the form, the upload is removed automatically after 24 hours.

If Cloudinary can't be reached when something is deleted, the site change still goes through, and the API retries the clean-up every 6 hours.

### Rating moderation

By default, a guest's rating appears immediately (status `approved`). When **"Approve ratings before they're shown"** is on (in the Ratings page), new and edited ratings are saved as `pending`. The guest sees an "awaiting review" note, and the rating doesn't count toward averages until an admin approves it.

Hidden ratings stay hidden even if the guest resubmits. Averages, counts and star distributions always use **approved ratings only**.

## Configuration

### Backend: `../server/.env`

Every option is documented in `../server/.env.example`.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | ✅ | — | MongoDB connection string, including the database name |
| `PORT` | | `5000` | Port for the API and Socket.IO |
| `CORS_ORIGIN` | | `http://localhost:8080` | Comma-separated browser origins allowed to call the API (credentials are allowed for these origins only) |
| `NODE_ENV` | | `development` | `production` turns on secure cookies (with `COOKIE_SECURE=auto`) and blocks the seed script unless you pass `--force` |
| `RATING_RATE_LIMIT_MAX` / `RATING_RATE_LIMIT_WINDOW_MINUTES` | | `20` / `15` | Maximum rating submissions per IP address in each time window |
| `TRUST_PROXY` | | `0` | Number of reverse proxies in front of the API. Needed so rate limiting sees each visitor's real IP address |
| `SESSION_TTL_HOURS` | | `12` | How long an admin stays signed in |
| `COOKIE_SECURE` | | `auto` | `auto` = secure cookies when `NODE_ENV=production`. Use `true` whenever the site is served over HTTPS |
| `LOGIN_RATE_LIMIT_MAX` | | `10` | Admin sign-in attempts per IP address per 15 minutes |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | | — | Turn on image uploads (set all three, or none). See [Image uploads](#image-uploads-cloudinary) |
| `CLOUDINARY_FOLDER` | | `gagan-events` | Cloudinary folder that uploads go into |

If any value is invalid, the server stops at startup and prints which setting is wrong. In production it also warns if cookies aren't secure.

### Frontend: `.env.local` (optional)

See [`.env.example`](.env.example).

| Variable | Purpose |
| --- | --- |
| `VITE_DEV_API_PROXY` | Development only: where the dev server forwards `/api` and `/socket.io` (default `http://localhost:5000`) |
| `VITE_API_URL` | Production: public URL of the API if it runs on a different domain from the website. Leave empty if both share one domain |
| `VITE_SOCKET_URL` | Optional: Socket.IO URL, if it differs from `VITE_API_URL` |

## Demo data

`../server/seed/seed.js` is the only source of sample content. It writes records to MongoDB on request:

```bash
cd ../server
npm run seed                      # add or update sample categories, 10 events (matched by slug) and testimonials
npm run seed -- --reset           # first DELETE all events, categories, testimonials and ratings (admin accounts and homepage text are kept)
npm run seed -- --with-ratings    # also add sample ratings, marked with the clientId prefix "sample-"
```

The sample events and testimonials are placeholder copy from the original prototype, stored in `../server/seed/data/*.json`. **Replace them with the business's real events and genuine client testimonials before launch.** The easiest way is the admin panel. By default the seed adds no ratings, so ratings come only from real visitors.

To remove sample ratings later, filter the Ratings page by searching, or run `db.ratings.deleteMany({ clientId: /^sample-/ })` in mongosh followed by `npm run ratings:recalculate`.

On startup, the server runs small, safe migrations:

- Older ratings get the `approved` status.
- A category record is created for any category an event already uses.
- The homepage content document is created with the default text.

## How ratings work

1. A visitor submits 1–5 stars, with an optional comment, via `POST /api/events/:slug/ratings`.
2. The rating is saved in the `ratings` collection. Each browser has an anonymous ID stored in localStorage, and there is one rating per event per ID, so submitting again updates the earlier rating. If moderation is on, it's saved as `pending`.
3. The server recalculates the event's average, count and star distribution from approved ratings. It saves the average and count on the event so lists can sort and filter by rating. A timestamp check stops an older calculation from overwriting a newer one when ratings arrive at the same time.
4. The new summary is broadcast to every connected browser as the Socket.IO event `rating:updated`. Admin moderation (approve, hide, delete) triggers the same broadcast. The frontend updates every card, ranking and detail view that shows that event. After a reconnect it re-downloads the data from the API, which is always the source of truth.

The anonymous browser ID prevents accidental duplicates, but it is not a login. Someone determined could clear their storage and rate again. The per-IP rate limit and moderation reduce this.

`npm run ratings:recalculate` (in `../server`) rebuilds every cached average from the `ratings` collection. Run it after editing ratings directly in the database.

## API reference

All responses are JSON. Successful responses wrap the result in `{ "data": ... }`. Errors look like this:

```json
{ "error": { "status": 400, "code": "VALIDATION_ERROR", "message": "The request contains invalid values.",
             "details": [{ "field": "score", "message": "score must be between 1 and 5" }] } }
```

Error codes:

- **400:** `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_ID`
- **401:** `UNAUTHENTICATED`, `INVALID_CREDENTIALS`
- **403:** `FORBIDDEN`, `CSRF_FAILED`
- **404:** `NOT_FOUND`, `ROUTE_NOT_FOUND`
- **409:** `DUPLICATE`, `CATEGORY_IN_USE`, `LAST_ADMIN`
- **413:** `PAYLOAD_TOO_LARGE`
- **423:** `ACCOUNT_LOCKED`
- **429:** `RATE_LIMITED`
- **500:** `INTERNAL_ERROR`
- **503:** `DATABASE_UNAVAILABLE`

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
| `/media/config` · `/media` · `/media/:id` | GET · GET, POST · DELETE | Upload = `POST` with the raw image bytes as the body (≤ 10 MB) and an optional `X-File-Name` header. List shows where each image is used. `DELETE` returns `409 MEDIA_IN_USE` while the image is still used |
| `/users` · `/users/:id` · `/users/:id/password` | GET, POST · PATCH · POST | **Admin role only** |

### Socket.IO events (server → client)

- `rating:updated`: `{ eventId, slug, rating: { average, count, distribution } }`
- `rating:submitted`: `{ slug, status }`. Lets the admin panel refresh its pending count.
- `content:updated`: `{ type: "events" | "categories" | "testimonials" | "site" }`. Visitors' browsers refetch that content.

## Scripts

| Where | Command | What it does |
| --- | --- | --- |
| this folder | `npm run dev` | Vite dev server on port 8080, with the API proxy |
| this folder | `npm run dev:all` | API + website together |
| this folder | `npm run server:install` / `npm run seed` / `npm run admin:create -- …` | Shortcuts to the matching `../server` commands |
| this folder | `npm run build` / `npm run preview` | Production build / serve the build locally (also proxies the API) |
| this folder | `npm test` | Frontend unit tests (Vitest) |
| this folder | `npm run lint` | ESLint |
| `../server` | `npm run dev` / `npm start` | API with auto-reload on file changes / API for production |
| `../server` | `npm run seed` | Write demo data (see above) |
| `../server` | `npm run admin:create -- --email … --name "…" [--role editor] [--reset-password]` | Create an admin account or reset its password |
| `../server` | `npm run ratings:recalculate` | Rebuild cached rating averages |
| `../server` | `npm test` | API and admin integration tests against a temporary MongoDB database, which is deleted afterwards. Tests that need MongoDB are skipped if it isn't running. Override with `MONGODB_TEST_URI` |

## Deploy (Vercel + Render, custom domain)

The website goes on **Vercel**, the API on **Render**, the database on **MongoDB Atlas**, and images on **Cloudinary**. With a custom domain, the setup looks like this. `gaganevents.com` below stands for your domain.

| Address | Serves | Host |
| --- | --- | --- |
| `https://gaganevents.com` (and `www.`) | Website and admin panel | Vercel (project root: `gaganevents-main/`, config: [`vercel.json`](vercel.json)) |
| `https://api.gaganevents.com` | API and live updates | Render (config: [`../render.yaml`](../render.yaml)) |

Both addresses belong to one domain, so the admin login cookie (`SameSite=Strict`, `Secure`) works without any proxy.

### 1. Put the code on GitHub

The repository root is the **parent folder**, which holds both `gaganevents-main/` and `server/`. Create an empty **private** repository on GitHub, then run this from the parent folder:

```bash
git remote add origin https://github.com/<you>/gagan-events.git
git push -u origin main
```

`.env` files are git-ignored. Secrets go into the Render and Vercel dashboards, never into Git.

### 2. Database: MongoDB Atlas

1. Create a free **M0** cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas). Choose AWS **Mumbai** or **Singapore** so it's close to the API.
2. **Database Access:** add a database user with a long random password.
3. **Network Access:** allow `0.0.0.0/0`. Render's free and starter plans don't have fixed IP addresses, so this is required. Access is still protected by the user and password.
4. **Connect → Drivers:** copy the connection string and add the database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/gagan-events?retryWrites=true&w=majority`

### 3. API: Render

1. In [Render](https://render.com), choose **New → Blueprint** and pick your repository. It reads `render.yaml`.
2. Fill in the values it asks for:

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | The Atlas string from step 2 |
   | `CORS_ORIGIN` | `https://gaganevents.com,https://www.gaganevents.com` (exact addresses, no trailing slash) |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From the Cloudinary console. See [Image uploads](#image-uploads-cloudinary) |

   The blueprint already sets `NODE_ENV=production`, `TRUST_PROXY=1`, `COOKIE_SECURE=true` and Node 22.
3. Wait for the deploy to finish. The log should show `Listening on …` and `Image uploads: Cloudinary "…"`.
4. **Settings → Custom Domains:** add `api.gaganevents.com`. At your domain provider, create the **CNAME** record Render shows (`api` → `gagan-events-api.onrender.com`). Render issues the HTTPS certificate automatically.
5. Check that `https://api.gaganevents.com/api/health` returns `{"status":"ok","database":"connected"}`.

> **Plans:** `render.yaml` uses the **free** plan, which sleeps after 15 idle minutes. The first visit after that waits about 50 seconds, and the 6-hourly Cloudinary clean-up only runs while the API is awake. For a business site, switch to **Starter** (always on) in the Render dashboard or in `render.yaml`.

In production, the API refuses to start if `CORS_ORIGIN` is missing, isn't `https://`, or points to localhost. The log says exactly which value is wrong.

### 4. Create your admin on the live database

Render's free plan has no shell, so run the script from your own computer against Atlas. In PowerShell, from the `server` folder:

```powershell
$env:MONGODB_URI = "mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/gagan-events?retryWrites=true&w=majority"
npm run admin:create -- --email you@example.com --name "Your Name"
Remove-Item Env:MONGODB_URI
```

The script asks for a password (at least 12 characters). Your local `.env` is not changed.

### 5. Website: Vercel

1. In [Vercel](https://vercel.com), choose **Add New → Project** and import the repository.
2. Set **Root Directory** to `gaganevents-main`. The framework (Vite), build command and output directory come from `vercel.json`.
3. Under **Environment Variables**, set `VITE_API_URL` = `https://api.gaganevents.com` for Production (and Preview).
   - Live updates use the same address automatically, so `VITE_SOCKET_URL` isn't needed.
   - `VITE_` values are built into the site, so **redeploy** after changing one.
4. Deploy, then add the domain under **Settings → Domains**:
   - Add `gaganevents.com` and `www.gaganevents.com`, and let Vercel redirect one to the other.
   - Create the DNS records Vercel shows. That's usually an `A` record for the bare domain and a `CNAME` for `www`.
   - Both addresses must be in the API's `CORS_ORIGIN`.

`vercel.json` already handles the following:
- Page addresses like `/events/garden-wedding` or `/admin/ratings` load correctly when refreshed or opened directly.
- Built files are cached for a long time.
- Basic security headers are sent.
- `/admin` is marked `noindex`.

### 6. Check that everything works

1. Open `https://gaganevents.com`. The page loads, and the "Live updates on" indicator appears.
2. Sign in at `https://gaganevents.com/admin`.
3. Create a category, then an event with an uploaded photo, and **Publish** it. It appears on the public site right away.

### Updating the live site

Push to GitHub with `git push`. Vercel and Render both rebuild and redeploy automatically. Database content isn't touched by deploys.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| Site shows "We couldn't reach the server" | `VITE_API_URL` is wrong or missing on Vercel (redeploy after fixing it), or the API is asleep or failing. Check `/api/health`. |
| Browser console shows a CORS error | The site's exact address (including `www.` or not) is missing from `CORS_ORIGIN` on Render. |
| Admin sign-in succeeds but you're sent back to the login page | The site and API aren't on the same domain (for example, the site is opened on `*.vercel.app`). Use your custom domain for both. |
| Render log says "MongoServerSelectionError" | Atlas **Network Access** doesn't allow `0.0.0.0/0`, or the password in `MONGODB_URI` contains special characters that aren't URL-encoded. |
| "Uploads are off" in the admin panel | The `CLOUDINARY_*` keys aren't set on Render. |

## Project structure

```
../server/
  src/
    index.js            starts the server: config → MongoDB → migrations → HTTP + Socket.IO
    app.js              Express app (security headers, CORS, JSON limits, rate limit, routes, errors)
    config.js           checks environment variables
    auth/               password hashing, sessions, CSRF and role checks
    models/             Event, Category, Rating, Testimonial, SiteContent, AdminUser, Session, Media
    routes/             public: events (+ ratings, categories), testimonials, site
    routes/admin/       auth, dashboard, events, categories, testimonials, ratings, site, media, users
    services/ratings.js rating calculations from approved ratings
    services/media.js   Cloudinary uploads and deleting images nothing uses
    siteContent.js      homepage defaults + validation
    migrations.js       idempotent startup migrations
  scripts/create-admin.js
  seed/                 seed.js, recalculate-ratings.js, data/*.json (sample content)
  test/                 api.test.js, admin.test.js
src/                    (this folder)
  lib/api.ts            typed API client and ApiError
  lib/siteContent.ts    homepage defaults + local cache
  lib/realtime.ts       shared Socket.IO connection and status
  hooks/useEventsApi.ts data hooks and live updates
  components/           EventCard, RatingPanel, RatingStars, LiveIndicator, QueryStates, TestimonialSlider, Navbar, Footer, …
  pages/                Index (home), Events (search/filter), EventDetail, NotFound
  admin/                admin panel (lazy-loaded at /admin)
    AdminApp.tsx  AdminLayout.tsx  AdminAuth.tsx  adminApi.ts  ui.tsx  helpers.ts  mediaUpload.ts
    pages/              Login, Dashboard, Events, EventEditor, Categories, Testimonials, Ratings, Homepage, Team, Account
```

Old URLs still work: `/themes` redirects to `/events`, and `/theme/:id` redirects to `/events/:slug`.
