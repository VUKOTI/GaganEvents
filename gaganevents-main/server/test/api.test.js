/**
 * Integration tests against a real MongoDB. Uses a throwaway database that is
 * dropped afterwards. Point MONGODB_TEST_URI elsewhere if needed:
 *
 *   MONGODB_TEST_URI=mongodb://127.0.0.1:27017/gagan-events-test npm test
 *
 * The suite is skipped (not failed) when MongoDB is unreachable.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { io as ioClient } from "socket.io-client";
import { createApp } from "../src/app.js";
import { createRealtime, RATING_UPDATED_EVENT } from "../src/realtime.js";
import { Event } from "../src/models/Event.js";
import { Testimonial } from "../src/models/Testimonial.js";
import { Rating } from "../src/models/Rating.js";
import { Category } from "../src/models/Category.js";

const TEST_URI =
  process.env.MONGODB_TEST_URI ?? `mongodb://127.0.0.1:27017/gagan-events-test-${process.pid}`;

let mongoAvailable = true;
try {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2500 });
} catch {
  mongoAvailable = false;
}

describe("Gagan Events API", { skip: !mongoAvailable && "MongoDB not reachable" }, () => {
  let server;
  let baseUrl;
  let realtime;

  const api = async (path, init = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    return { status: res.status, body: await res.json() };
  };
  const rate = (slug, body) => api(`/api/events/${slug}/ratings`, { method: "POST", body: JSON.stringify(body) });

  before(async () => {
    await Promise.all([Event.syncIndexes(), Rating.syncIndexes(), Testimonial.syncIndexes(), Category.syncIndexes()]);
    await Category.create([
      { slug: "wedding", name: "Weddings" },
      { slug: "corporate", name: "Corporate" },
    ]);
    const base = {
      shortDescription: "desc",
      heroImage: "theme-garden",
      budgetRange: "₹1L - ₹2L",
    };
    const [garden, gala] = await Event.create([
      { ...base, slug: "garden-party", title: "Garden Party", category: "wedding", featured: true, timeline: ["4 PM: Arrival"] },
      { ...base, slug: "corporate-gala", title: "Corporate Gala", category: "corporate" },
      { ...base, slug: "hidden-event", title: "Hidden", category: "wedding", published: false },
    ]);
    await Testimonial.create([
      { name: "Asha", message: "Lovely", event: garden._id, featured: true },
      { name: "Ravi", message: "Great", event: gala._id },
    ]);

    let app;
    app = createApp({
      corsOrigins: ["http://localhost:8080"],
      ratingRateLimit: { max: 1000, windowMs: 60_000 },
      onRatingUpdated: (payload) => realtime.emitRatingUpdate(payload),
    });
    server = http.createServer(app);
    realtime = createRealtime(server, { corsOrigins: ["http://localhost:8080"] });
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    realtime?.io.close();
    await new Promise((resolve) => server?.close(resolve) ?? resolve());
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test("health reports a connected database", async () => {
    const { status, body } = await api("/api/health");
    assert.equal(status, 200);
    assert.equal(body.database, "connected");
  });

  test("lists only published events, with pagination meta", async () => {
    const { status, body } = await api("/api/events");
    assert.equal(status, 200);
    assert.deepEqual(body.data.map((e) => e.slug).sort(), ["corporate-gala", "garden-party"]);
    assert.equal(body.meta.total, 2);
    assert.equal(body.data[0].slug, "garden-party", "featured events sort first");
    assert.deepEqual(body.data[0].rating, { average: 0, count: 0 });
    assert.equal(body.data[0].overview, undefined, "list omits heavy detail fields");
  });

  test("filters by category and search text (regex-safe)", async () => {
    const byCat = await api("/api/events?category=corporate");
    assert.deepEqual(byCat.body.data.map((e) => e.slug), ["corporate-gala"]);
    const bySearch = await api("/api/events?q=garden");
    assert.deepEqual(bySearch.body.data.map((e) => e.slug), ["garden-party"]);
    const special = await api(`/api/events?q=${encodeURIComponent("(.*")}`);
    assert.equal(special.status, 200);
    assert.equal(special.body.data.length, 0);
  });

  test("rejects invalid query parameters with details", async () => {
    const { status, body } = await api("/api/events?limit=500&sort=random");
    assert.equal(status, 400);
    assert.equal(body.error.code, "VALIDATION_ERROR");
    const fields = body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ["limit", "sort"]);
  });

  test("returns event details and 404s for unknown or unpublished events", async () => {
    const ok = await api("/api/events/garden-party");
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.data.timeline, ["4 PM: Arrival"]);
    assert.deepEqual(ok.body.data.rating.distribution, { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

    const missing = await api("/api/events/does-not-exist");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "NOT_FOUND");
    assert.equal((await api("/api/events/hidden-event")).status, 404);
    assert.equal((await api("/api/events/Bad%20Slug!")).status, 400);
  });

  test("persists ratings, recalculates the average and broadcasts it live", async () => {
    const client = ioClient(baseUrl, { transports: ["websocket"], forceNew: true });
    await new Promise((resolve, reject) => {
      client.on("connect", resolve);
      client.on("connect_error", reject);
    });
    const received = [];
    client.on(RATING_UPDATED_EVENT, (p) => received.push(p));

    const first = await rate("garden-party", { score: 5, clientId: "client-aaaa1111" });
    assert.equal(first.status, 201);
    assert.equal(first.body.data.created, true);
    assert.equal(first.body.data.summary.average, 5);

    const second = await rate("garden-party", { score: 2, clientId: "client-bbbb2222", comment: " ok " });
    assert.equal(second.status, 201);
    assert.equal(second.body.data.summary.average, 3.5);
    assert.equal(second.body.data.summary.count, 2);
    assert.equal(second.body.data.yourRating.comment, "ok");

    // Same visitor changes their mind: updated, not duplicated.
    const changed = await rate("garden-party", { score: 3, clientId: "client-bbbb2222" });
    assert.equal(changed.status, 200);
    assert.equal(changed.body.data.created, false);
    assert.equal(changed.body.data.summary.average, 4);
    assert.equal(changed.body.data.summary.count, 2);
    assert.deepEqual(changed.body.data.summary.distribution, { 1: 0, 2: 0, 3: 1, 4: 0, 5: 1 });

    assert.equal(await Rating.countDocuments(), 2, "ratings are stored in MongoDB");
    const cached = await Event.findOne({ slug: "garden-party" }).lean();
    assert.equal(cached.ratingAverage, 4);
    assert.equal(cached.ratingCount, 2);

    await new Promise((r) => setTimeout(r, 150));
    client.close();
    assert.equal(received.length, 3);
    assert.equal(received.at(-1).slug, "garden-party");
    assert.equal(received.at(-1).rating.average, 4);

    const summary = await api("/api/events/garden-party/ratings?clientId=client-bbbb2222");
    assert.equal(summary.body.data.yourRating.score, 3);

    const sorted = await api("/api/events?sort=rating&minRating=3.5");
    assert.deepEqual(sorted.body.data.map((e) => e.slug), ["garden-party"]);
  });

  test("handles concurrent ratings consistently", async () => {
    await Promise.all(
      Array.from({ length: 12 }, (_, i) => rate("corporate-gala", { score: (i % 5) + 1, clientId: `concurrent-${i}xyz` })),
    );
    const stored = await Rating.find({ event: (await Event.findOne({ slug: "corporate-gala" }))._id }).lean();
    const expected = Math.round((stored.reduce((s, r) => s + r.score, 0) / stored.length) * 100) / 100;
    const cached = await Event.findOne({ slug: "corporate-gala" }).lean();
    assert.equal(cached.ratingCount, 12);
    assert.equal(cached.ratingAverage, expected);
  });

  test("validates rating submissions", async () => {
    const cases = [
      [{ score: 6, clientId: "client-aaaa1111" }, "score"],
      [{ score: 3.5, clientId: "client-aaaa1111" }, "score"],
      [{ score: "5", clientId: "client-aaaa1111" }, "score"],
      [{ score: 4 }, "clientId"],
      [{ score: 4, clientId: "x" }, "clientId"],
      [{ score: 4, clientId: "client-aaaa1111", comment: "x".repeat(501) }, "comment"],
      [{ score: 4, clientId: "client-aaaa1111", admin: true }, "(root)"],
    ];
    for (const [body, field] of cases) {
      const res = await rate("garden-party", body);
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.equal(res.body.error.code, "VALIDATION_ERROR");
      assert.ok(res.body.error.details.some((d) => d.field === field), `${field} in ${JSON.stringify(res.body)}`);
    }
    const badJson = await api("/api/events/garden-party/ratings", { method: "POST", body: "{nope" });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.error.code, "INVALID_JSON");
    assert.equal((await rate("does-not-exist", { score: 4, clientId: "client-aaaa1111" })).status, 404);
  });

  test("lists testimonials, optionally per event", async () => {
    const all = await api("/api/testimonials");
    assert.equal(all.status, 200);
    assert.equal(all.body.data.length, 2);
    assert.equal(all.body.data[0].name, "Asha", "featured first");
    assert.deepEqual(all.body.data[0].event, { slug: "garden-party", title: "Garden Party" });

    const forGala = await api("/api/testimonials?event=corporate-gala");
    assert.deepEqual(forGala.body.data.map((t) => t.name), ["Ravi"]);
    assert.equal((await api("/api/testimonials?event=nope")).status, 404);
  });

  test("derives categories with counts and rating summaries", async () => {
    const { body } = await api("/api/categories");
    const wedding = body.data.find((c) => c.slug === "wedding");
    assert.equal(wedding.eventCount, 1, "unpublished events are excluded");
    assert.equal(wedding.name, "Weddings", "names come from the managed Category collection");
    assert.equal(wedding.rating.count, 2);
    assert.equal(wedding.rating.average, 4);
  });

  test("serves an events sitemap with published events only", async () => {
    for (const path of ["/sitemap-events.xml", "/api/sitemap-events.xml"]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 200, path);
      assert.match(res.headers.get("content-type"), /application\/xml/);
      const xml = await res.text();
      assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
      assert.ok(xml.includes(`<loc>${baseUrl}/events/garden-party</loc>`), "published event listed");
      assert.ok(xml.includes(`<loc>${baseUrl}/events/corporate-gala</loc>`), "published event listed");
      assert.ok(!xml.includes("hidden-event"), "unpublished events are not listed");
      assert.match(xml, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    }
  });

  test("unknown routes return JSON 404", async () => {
    const { status, body } = await api("/api/nope");
    assert.equal(status, 404);
    assert.equal(body.error.code, "ROUTE_NOT_FOUND");
  });
});

describe("Gagan Events API without a database", () => {
  test("returns 503 instead of hanging", async () => {
    const app = createApp({ isDbReady: () => false });
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    try {
      const res = await fetch(`${url}/api/events`);
      assert.equal(res.status, 503);
      assert.equal((await res.json()).error.code, "DATABASE_UNAVAILABLE");
      assert.equal((await fetch(`${url}/api/health`)).status, 503);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
