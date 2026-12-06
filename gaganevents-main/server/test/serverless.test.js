/**
 * Vercel deployment: the serverless handler, polling updates (instead of
 * Socket.IO), rate limits shared between function instances, and the
 * scheduled clean-up endpoint. Uses a throwaway MongoDB database.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const TEST_URI = process.env.MONGODB_TEST_URI_SERVERLESS ?? `mongodb://127.0.0.1:27017/gagan-events-serverless-test-${process.pid}`;

// Configure the process like a Vercel Function *before* any app module loads.
process.env.VERCEL = "1";
process.env.MONGODB_URI = TEST_URI;
process.env.CRON_SECRET = "test-cron-secret";
process.env.RATING_RATE_LIMIT_MAX = "3";
for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "CORS_ORIGIN"]) process.env[key] = "";

const { default: mongoose } = await import("mongoose");

let mongoAvailable = true;
try {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2500 });
} catch {
  mongoAvailable = false;
}

describe("Vercel serverless API", { skip: !mongoAvailable && "MongoDB not reachable" }, () => {
  const servers = [];
  let handler;
  let Event;
  let Category;

  /** Serve a request handler on a random port, like one function instance. */
  async function serve(fn) {
    const server = http.createServer(fn);
    await new Promise((resolve) => server.listen(0, resolve));
    servers.push(server);
    return `http://127.0.0.1:${server.address().port}`;
  }
  const json = async (url, init) => {
    const res = await fetch(url, init);
    return { status: res.status, body: await res.json() };
  };
  const rate = (base, slug, clientId, score = 5) =>
    json(`${base}/api/events/${slug}/ratings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, score }),
    });

  before(async () => {
    ({ default: handler } = await import("../src/serverless.js"));
    ({ Event } = await import("../src/models/Event.js"));
    ({ Category } = await import("../src/models/Category.js"));
    await Category.create({ slug: "wedding", name: "Wedding" });
    await Event.create([
      { slug: "garden-party", title: "Garden party", category: "wedding", shortDescription: "Outdoors", heroImage: "theme-garden" },
      { slug: "beach-day", title: "Beach day", category: "wedding", shortDescription: "By the sea", heroImage: "theme-beach" },
    ]);
  });

  after(async () => {
    await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test("the function handler serves the API and the public site's data", async () => {
    const base = await serve(handler);
    assert.deepEqual((await json(`${base}/api/health`)).body, { status: "ok", database: "connected" });
    const events = await json(`${base}/api/events`);
    assert.equal(events.status, 200);
    assert.equal(events.body.meta.total, 2);
  });

  test("pages that poll /api/updates receive rating changes", async () => {
    const base = await serve(handler);
    const first = await json(`${base}/api/updates`);
    assert.equal(first.body.data.reset, true, "first poll starts from scratch");
    const since = first.body.data.now;

    assert.equal((await rate(base, "garden-party", "visitor-feed-1", 4)).status, 201);

    const next = await json(`${base}/api/updates?since=${encodeURIComponent(since)}`);
    assert.equal(next.body.data.reset, false);
    const names = next.body.data.events.map((e) => e.name);
    assert.ok(names.includes("rating:updated"));
    assert.ok(names.includes("rating:submitted"));
    const update = next.body.data.events.find((e) => e.name === "rating:updated");
    assert.equal(update.payload.slug, "garden-party");
    assert.equal(update.payload.rating.average, 4);

    assert.equal((await json(`${base}/api/updates?since=not-a-date`)).body.data.reset, true);
  });

  test("rate limits hold across separate function instances", async () => {
    // Two instances share nothing but the database, like Vercel functions.
    const a = await serve(handler);
    const b = await serve(handler);
    const statuses = [];
    for (const [i, base] of [a, b, a, b].entries()) statuses.push((await rate(base, "beach-day", `limit-visitor-${i}`)).status);
    // RATING_RATE_LIMIT_MAX=3, and one rating was already sent by the previous test from this IP.
    assert.deepEqual(statuses, [201, 201, 429, 429]);
  });

  test("the scheduled clean-up needs the cron secret", async () => {
    const base = await serve(handler);
    assert.equal((await json(`${base}/api/cron/media-sweep`)).status, 401);
    assert.equal((await json(`${base}/api/cron/media-sweep`, { headers: { Authorization: "Bearer wrong" } })).status, 401);
    const ok = await json(`${base}/api/cron/media-sweep`, { headers: { Authorization: "Bearer test-cron-secret" } });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.data, { removed: 0 });
  });
});
