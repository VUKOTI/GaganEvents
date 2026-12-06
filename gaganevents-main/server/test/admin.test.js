/**
 * Admin API integration tests (auth, authorization, CSRF, content management,
 * moderation and live notifications) against a throwaway MongoDB database.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { AdminUser } from "../src/models/AdminUser.js";
import { Category } from "../src/models/Category.js";
import { Event } from "../src/models/Event.js";
import { Rating } from "../src/models/Rating.js";
import { Session } from "../src/models/Session.js";
import { Testimonial } from "../src/models/Testimonial.js";
import { SiteContent } from "../src/models/SiteContent.js";
import { hashPassword } from "../src/auth/password.js";
import { runMigrations } from "../src/migrations.js";

const TEST_URI =
  process.env.MONGODB_TEST_URI_ADMIN ?? `mongodb://127.0.0.1:27017/gagan-events-admin-test-${process.pid}`;

let mongoAvailable = true;
try {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2500 });
} catch {
  mongoAvailable = false;
}

const ADMIN = { email: "owner@example.com", password: "correct horse battery staple" };
const EDITOR = { email: "editor@example.com", password: "another long passphrase 42" };

describe("Admin API", { skip: !mongoAvailable && "MongoDB not reachable" }, () => {
  let server;
  let baseUrl;
  const notifications = [];

  /** Minimal browser-like client that keeps the session cookie and CSRF token. */
  function client() {
    let cookie = "";
    let csrf = "";
    const call = async (method, path, body, { withCsrf = true, raw = false } = {}) => {
      const headers = { "Content-Type": "application/json" };
      if (cookie) headers.Cookie = cookie;
      if (withCsrf && csrf) headers["X-CSRF-Token"] = csrf;
      const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) {
        const pair = setCookie.split(";")[0];
        cookie = pair.endsWith("=") ? "" : pair;
      }
      const json = await res.json();
      if (json?.data?.csrfToken) csrf = json.data.csrfToken;
      return { status: res.status, body: json, setCookie, ...(raw ? { res } : {}) };
    };
    return {
      call,
      get: (p, o) => call("GET", p, undefined, o),
      post: (p, b, o) => call("POST", p, b, o),
      patch: (p, b, o) => call("PATCH", p, b, o),
      put: (p, b, o) => call("PUT", p, b, o),
      del: (p, o) => call("DELETE", p, undefined, o),
      login: (creds) => call("POST", "/api/admin/auth/login", creds),
      get cookie() {
        return cookie;
      },
      set cookie(v) {
        cookie = v;
      },
    };
  }

  before(async () => {
    await Promise.all(
      [AdminUser, Category, Event, Rating, Session, Testimonial, SiteContent].map((m) => m.syncIndexes()),
    );
    await AdminUser.create([
      { email: ADMIN.email, name: "Owner", role: "admin", passwordHash: await hashPassword(ADMIN.password) },
      { email: EDITOR.email, name: "Ed", role: "editor", passwordHash: await hashPassword(EDITOR.password) },
    ]);
    await Category.create({ slug: "wedding", name: "Wedding" });
    await runMigrations();

    const app = createApp({
      corsOrigins: ["http://localhost:8080"],
      ratingRateLimit: { max: 1000, windowMs: 60_000 },
      auth: { sessionTtlMs: 60 * 60 * 1000, secureCookies: false, loginRateLimitMax: 1000 },
      notify: {
        ratingUpdated: (p) => notifications.push(["rating:updated", p]),
        ratingSubmitted: (p) => notifications.push(["rating:submitted", p]),
        contentUpdated: (p) => notifications.push(["content:updated", p]),
      },
    });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server?.close(resolve) ?? resolve());
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  // ------------------------------------------------------------ security

  test("admin endpoints require authentication", async () => {
    const anon = client();
    for (const path of ["/api/admin/dashboard", "/api/admin/events", "/api/admin/ratings", "/api/admin/users", "/api/admin/auth/me"]) {
      const res = await anon.get(path);
      assert.equal(res.status, 401, path);
      assert.equal(res.body.error.code, "UNAUTHENTICATED");
    }
    const res = await anon.post("/api/admin/events", { title: "x" });
    assert.equal(res.status, 401);
  });

  test("login sets a hardened session cookie and rejects bad credentials uniformly", async () => {
    const c = client();
    const wrong = await c.login({ email: ADMIN.email, password: "nope nope nope" });
    const unknown = await c.login({ email: "ghost@example.com", password: "nope nope nope" });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error.message, unknown.body.error.message, "no account enumeration");

    const ok = await c.login(ADMIN);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.user.role, "admin");
    assert.equal(ok.body.data.user.passwordHash, undefined);
    assert.match(ok.setCookie, /HttpOnly/i);
    assert.match(ok.setCookie, /SameSite=Strict/i);
    assert.match(ok.setCookie, /Path=\/api/i);
    const stored = await Session.findOne().lean();
    assert.ok(!ok.setCookie.includes(stored.tokenHash), "only a hash of the token is stored");

    const me = await c.get("/api/admin/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, ADMIN.email);
  });

  test("state-changing requests require the CSRF token", async () => {
    const c = client();
    await c.login(ADMIN);
    const res = await c.post("/api/admin/categories", { name: "Birthday" }, { withCsrf: false });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, "CSRF_FAILED");
    assert.equal(await Category.countDocuments({ slug: "birthday" }), 0);
    // Reads don't need it.
    assert.equal((await c.get("/api/admin/categories", { withCsrf: false })).status, 200);
  });

  test("editors manage content but not the team", async () => {
    const ed = client();
    await ed.login(EDITOR);
    assert.equal((await ed.get("/api/admin/dashboard")).status, 200);
    const users = await ed.get("/api/admin/users");
    assert.equal(users.status, 403);
    assert.equal(users.body.error.code, "FORBIDDEN");
    const create = await ed.post("/api/admin/users", { email: "x@example.com", name: "X", role: "admin", password: "long enough password!!" });
    assert.equal(create.status, 403);
  });

  test("repeated wrong passwords lock the account", async () => {
    await AdminUser.create({ email: "lock@example.com", name: "L", role: "editor", passwordHash: await hashPassword("the right password 1") });
    const c = client();
    for (let i = 0; i < 5; i += 1) await c.login({ email: "lock@example.com", password: "wrong password here" });
    const locked = await c.login({ email: "lock@example.com", password: "the right password 1" });
    assert.equal(locked.status, 423);
    assert.equal(locked.body.error.code, "ACCOUNT_LOCKED");
  });

  test("logout ends the session server-side", async () => {
    const c = client();
    await c.login(ADMIN);
    const saved = c.cookie;
    assert.equal((await c.post("/api/admin/auth/logout")).status, 200);
    c.cookie = saved; // replaying the old cookie must not work
    assert.equal((await c.get("/api/admin/auth/me")).status, 401);
  });

  // ------------------------------------------------------- content flows

  test("create, publish, feature, edit and delete events", async () => {
    const c = client();
    await c.login(ADMIN);
    notifications.length = 0;

    const bad = await c.post("/api/admin/events", { title: "", category: "nope", heroImage: "javascript:alert(1)" });
    assert.equal(bad.status, 400);
    const fields = bad.body.error.details.map((d) => d.field);
    assert.ok(fields.includes("title") && fields.includes("heroImage") && fields.includes("shortDescription"));

    const missingCat = await c.post("/api/admin/events", { title: "Party", category: "birthday", shortDescription: "d", heroImage: "theme-garden" });
    assert.equal(missingCat.status, 400);
    assert.equal(missingCat.body.error.details[0].field, "category");

    const created = await c.post("/api/admin/events", {
      title: "Lakeside Wedding",
      category: "wedding",
      shortDescription: "By the water",
      heroImage: "theme-garden",
      youtubeEmbedLink: "https://youtu.be/IL2EcMfDWZA",
      timeline: ["4 PM: Arrival"],
    });
    assert.equal(created.status, 201);
    const ev = created.body.data;
    assert.equal(ev.slug, "lakeside-wedding", "slug generated from title");
    assert.equal(ev.published, false, "new events start as drafts");
    assert.equal(ev.youtubeEmbedLink, "https://www.youtube.com/embed/IL2EcMfDWZA", "video links normalised");

    const pub = client();
    assert.equal((await pub.get("/api/events/lakeside-wedding")).status, 404, "drafts are not public");

    const dup = await c.post("/api/admin/events", { title: "Lakeside Wedding", category: "wedding", shortDescription: "x", heroImage: "theme-garden" });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, "DUPLICATE");

    const published = await c.patch(`/api/admin/events/${ev.id}`, { published: true, featured: true });
    assert.equal(published.body.data.published, true);
    const visible = await pub.get("/api/events/lakeside-wedding");
    assert.equal(visible.status, 200);
    assert.equal(visible.body.data.categoryName, "Wedding");
    const featuredList = await pub.get("/api/events?featured=true");
    assert.ok(featuredList.body.data.some((e) => e.slug === "lakeside-wedding"));
    assert.ok(notifications.some(([type, p]) => type === "content:updated" && p.type === "events"));

    const renamed = await c.patch(`/api/admin/events/${ev.id}`, { slug: "lakeside-celebration", title: "Lakeside Celebration" });
    assert.equal(renamed.body.data.slug, "lakeside-celebration");
    assert.equal((await pub.get("/api/events/lakeside-celebration")).status, 200);

    // Ratings + testimonial attached, then delete cascades.
    await pub.post("/api/events/lakeside-celebration/ratings", { score: 5, clientId: "visitor-1111" });
    const t = await c.post("/api/admin/testimonials", { name: "Asha", message: "Lovely", event: ev.id });
    assert.equal(t.status, 201);
    const del = await c.del(`/api/admin/events/${ev.id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.ratingsDeleted, 1);
    assert.equal(del.body.data.testimonialsUnlinked, 1);
    assert.equal(await Rating.countDocuments({ event: ev.id }), 0);
    assert.equal((await pub.get("/api/events/lakeside-celebration")).status, 404);
  });

  test("categories: create, rename, protect in-use categories", async () => {
    const c = client();
    await c.login(EDITOR);
    const created = await c.post("/api/admin/categories", { name: "Birthday Parties", sortOrder: 5 });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.slug, "birthday-parties");

    const renamed = await c.patch(`/api/admin/categories/${created.body.data.id}`, { name: "Birthdays" });
    assert.equal(renamed.body.data.name, "Birthdays");
    const slugChange = await c.patch(`/api/admin/categories/${created.body.data.id}`, { slug: "x" });
    assert.equal(slugChange.status, 400, "slugs are immutable");

    const ev = await c.post("/api/admin/events", { title: "Kids Party", category: "birthday-parties", shortDescription: "fun", heroImage: "theme-modern", published: true });
    const inUse = await c.del(`/api/admin/categories/${created.body.data.id}`);
    assert.equal(inUse.status, 409);
    assert.equal(inUse.body.error.code, "CATEGORY_IN_USE");

    const publicCats = await client().get("/api/categories");
    assert.ok(publicCats.body.data.some((cat) => cat.slug === "birthday-parties" && cat.name === "Birthdays"));

    await c.del(`/api/admin/events/${ev.body.data.id}`);
    assert.equal((await c.del(`/api/admin/categories/${created.body.data.id}`)).status, 200);
  });

  test("testimonials: hidden ones disappear from the public site", async () => {
    const c = client();
    await c.login(ADMIN);
    const t = await c.post("/api/admin/testimonials", { name: "Ravi", message: "Great team", featured: true });
    const pub = client();
    assert.ok((await pub.get("/api/testimonials")).body.data.some((x) => x.name === "Ravi"));
    await c.patch(`/api/admin/testimonials/${t.body.data.id}`, { published: false });
    assert.ok(!(await pub.get("/api/testimonials")).body.data.some((x) => x.name === "Ravi"));
    const search = await c.get("/api/admin/testimonials?q=great&status=hidden");
    assert.equal(search.body.data.length, 1);
    assert.equal((await c.del(`/api/admin/testimonials/${t.body.data.id}`)).status, 200);
  });

  test("homepage content is validated and served publicly", async () => {
    const c = client();
    await c.login(EDITOR);
    const current = (await c.get("/api/admin/site/homepage")).body.data.content;
    assert.equal(current.hero.title, "Discover the celebration that feels like");

    const bad = await c.put("/api/admin/site/homepage", { ...current, hero: { ...current.hero, title: "" }, contact: { ...current.contact, email: "not-an-email" } });
    assert.equal(bad.status, 400);
    const badFields = bad.body.error.details.map((d) => d.field);
    assert.ok(badFields.includes("hero.title") && badFields.includes("contact.email"));

    const updated = { ...current, hero: { ...current.hero, title: "Celebrate with us" } };
    assert.equal((await c.put("/api/admin/site/homepage", updated)).status, 200);
    const pub = await client().get("/api/site/homepage");
    assert.equal(pub.body.data.hero.title, "Celebrate with us");
  });

  test("rating moderation: pending, approve, hide, bulk delete — stats follow, updates broadcast", async () => {
    const c = client();
    await c.login(ADMIN);
    const ev = (await c.post("/api/admin/events", { title: "Gala", category: "wedding", shortDescription: "g", heroImage: "hero-corporate", published: true })).body.data;
    const pub = client();

    await pub.post("/api/events/gala/ratings", { score: 4, clientId: "visitor-aaaa" });

    // Switch moderation on.
    const site = (await c.get("/api/admin/site/homepage")).body.data.content;
    await c.put("/api/admin/site/homepage", { ...site, settings: { ratingModeration: true } });

    notifications.length = 0;
    const pending = await pub.post("/api/events/gala/ratings", { score: 1, clientId: "visitor-bbbb", comment: "spam spam" });
    assert.equal(pending.body.data.yourRating.visibility, "pending");
    assert.equal(pending.body.data.summary.count, 1, "pending ratings don't count");
    assert.ok(notifications.some(([type]) => type === "rating:submitted"));

    const queue = await c.get("/api/admin/ratings?status=pending");
    assert.equal(queue.body.data.length, 1);
    assert.equal(queue.body.meta.byStatus.pending, 1);
    const pendingId = queue.body.data[0].id;
    assert.equal(queue.body.data[0].event.slug, "gala");

    notifications.length = 0;
    await c.patch(`/api/admin/ratings/${pendingId}`, { status: "approved" });
    let summary = (await pub.get("/api/events/gala/ratings")).body.data;
    assert.equal(summary.count, 2);
    assert.equal(summary.average, 2.5);
    const live = notifications.find(([type]) => type === "rating:updated");
    assert.equal(live[1].slug, "gala");
    assert.equal(live[1].rating.average, 2.5);

    await c.patch(`/api/admin/ratings/${pendingId}`, { status: "hidden" });
    summary = (await pub.get("/api/events/gala/ratings")).body.data;
    assert.equal(summary.count, 1);
    assert.equal(summary.average, 4);
    assert.equal((await Event.findById(ev.id).lean()).ratingAverage, 4, "cached stats follow moderation");

    // A hidden visitor can't un-hide themselves by resubmitting.
    const again = await pub.post("/api/events/gala/ratings", { score: 5, clientId: "visitor-bbbb" });
    assert.equal(again.body.data.yourRating.visibility, "hidden");
    assert.equal(again.body.data.summary.count, 1);

    const all = (await c.get(`/api/admin/ratings?event=${ev.id}`)).body.data.map((r) => r.id);
    const bulk = await c.post("/api/admin/ratings/bulk", { ids: all, action: "delete" });
    assert.equal(bulk.body.data.changed, 2);
    summary = (await pub.get("/api/events/gala/ratings")).body.data;
    assert.equal(summary.count, 0);

    await c.put("/api/admin/site/homepage", { ...site, settings: { ratingModeration: false } });
  });

  test("dashboard summarises content and ratings", async () => {
    const c = client();
    await c.login(EDITOR);
    const d = (await c.get("/api/admin/dashboard")).body.data;
    for (const key of ["events", "categories", "testimonials", "ratings", "topRated", "recentRatings", "categoryBreakdown"]) {
      assert.ok(key in d, key);
    }
    assert.equal(typeof d.events.published, "number");
    assert.equal(typeof d.ratings.pending, "number");
  });

  // ------------------------------------------------------------- team

  test("team management guards against lock-out", async () => {
    const c = client();
    await c.login(ADMIN);
    const me = (await c.get("/api/admin/auth/me")).body.data.user;

    const weak = await c.post("/api/admin/users", { email: "new@example.com", name: "New", role: "editor", password: "short" });
    assert.equal(weak.status, 400);

    const created = await c.post("/api/admin/users", { email: "new@example.com", name: "New", role: "editor", password: "a perfectly fine passphrase" });
    assert.equal(created.status, 201);
    const dupe = await c.post("/api/admin/users", { email: "NEW@example.com", name: "Again", role: "editor", password: "a perfectly fine passphrase" });
    assert.equal(dupe.status, 409);

    assert.equal((await c.patch(`/api/admin/users/${me.id}`, { active: false })).status, 400, "can't deactivate yourself");
    assert.equal((await c.patch(`/api/admin/users/${me.id}`, { role: "editor" })).status, 400, "can't demote yourself");

    // Deactivating signs the user out immediately.
    const newbie = client();
    assert.equal((await newbie.login({ email: "new@example.com", password: "a perfectly fine passphrase" })).status, 200);
    await c.patch(`/api/admin/users/${created.body.data.id}`, { active: false });
    assert.equal((await newbie.get("/api/admin/auth/me")).status, 401);
    assert.equal((await newbie.login({ email: "new@example.com", password: "a perfectly fine passphrase" })).status, 401);
  });

  test("changing your password signs out other sessions", async () => {
    const a = client();
    const b = client();
    await a.login(EDITOR);
    await b.login(EDITOR);
    const wrong = await a.post("/api/admin/auth/password", { currentPassword: "nope", newPassword: "a brand new passphrase 7" });
    assert.equal(wrong.status, 400);
    const ok = await a.post("/api/admin/auth/password", { currentPassword: EDITOR.password, newPassword: "a brand new passphrase 7" });
    assert.equal(ok.status, 200);
    assert.equal((await a.get("/api/admin/auth/me")).status, 200, "current session kept");
    assert.equal((await b.get("/api/admin/auth/me")).status, 401, "other sessions revoked");
  });
});
