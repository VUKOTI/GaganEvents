/**
 * Image uploads (signed, browser → Cloudinary) and Cloudinary clean-up,
 * against a throwaway MongoDB database and an in-memory stand-in for Cloudinary.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { AdminUser } from "../src/models/AdminUser.js";
import { Category } from "../src/models/Category.js";
import { Event } from "../src/models/Event.js";
import { Media } from "../src/models/Media.js";
import { SiteContent } from "../src/models/SiteContent.js";
import { hashPassword } from "../src/auth/password.js";
import { createMediaService, MAX_UPLOAD_BYTES } from "../src/services/media.js";

const TEST_URI = process.env.MONGODB_TEST_URI_MEDIA ?? `mongodb://127.0.0.1:27017/gagan-events-media-test-${process.pid}`;

let mongoAvailable = true;
try {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2500 });
} catch {
  mongoAvailable = false;
}

const ADMIN = { email: "media-owner@example.com", password: "long enough media passphrase" };

/** In-memory Cloudinary: checks signatures like the real upload API would. */
function fakeCloudinary() {
  const sign = (params) =>
    "sig:" +
    Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");
  return {
    cloudName: "demo",
    apiKey: "public-key",
    folder: "gagan-events",
    files: new Map(),
    destroyed: [],
    failDestroy: false,
    sign,
    /** What the browser does: post the signed fields and the file to Cloudinary. */
    browserUpload(fields, bytes) {
      const { api_key: _key, signature, ...params } = fields;
      assert.equal(signature, sign(params), "signature must cover exactly the sent parameters");
      const publicId = `${fields.folder}/${fields.public_id}`;
      this.files.set(publicId, bytes);
      return { public_id: publicId };
    },
    async resource(publicId) {
      if (!this.files.has(publicId)) throw Object.assign(new Error("Resource not found"), { error: { http_code: 404 } });
      return { secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.jpg`, bytes: this.files.get(publicId), width: 10, height: 10, format: "jpg" };
    },
    async destroy(publicId) {
      if (this.failDestroy) throw new Error("network down");
      this.destroyed.push(publicId);
      this.files.delete(publicId);
    },
  };
}

describe("Media uploads (Cloudinary)", { skip: !mongoAvailable && "MongoDB not reachable" }, () => {
  let server;
  let baseUrl;
  let cookie = "";
  let csrf = "";
  const storage = fakeCloudinary();
  const media = createMediaService({ storage, logger: { error() {} } });

  async function call(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    if (cookie) headers.Cookie = cookie;
    if (csrf) headers["X-CSRF-Token"] = csrf;
    const res = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const json = await res.json();
    if (json?.data?.csrfToken) csrf = json.data.csrfToken;
    return { status: res.status, body: json };
  }

  /** The admin panel's full flow: sign → upload to Cloudinary → complete. */
  async function upload(filename = "photo.jpg", bytes = 2048) {
    const start = await call("POST", "/api/admin/media/uploads", { filename });
    assert.equal(start.status, 201, JSON.stringify(start.body));
    const { public_id } = storage.browserUpload(start.body.data.fields, bytes);
    const done = await call("POST", `/api/admin/media/uploads/${start.body.data.id}/complete`, { publicId: public_id });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    return done.body.data;
  }

  const eventBody = (heroImage, extra = {}) => ({
    title: "Media test event",
    slug: `media-test-${Math.random().toString(36).slice(2, 8)}`,
    category: "wedding",
    shortDescription: "An event used by the media tests.",
    heroImage,
    ...extra,
  });

  before(async () => {
    await Promise.all([AdminUser, Category, Event, Media, SiteContent].map((m) => m.syncIndexes()));
    await AdminUser.create({ email: ADMIN.email, name: "Owner", role: "admin", passwordHash: await hashPassword(ADMIN.password) });
    await Category.create({ slug: "wedding", name: "Wedding" });
    const app = createApp({ auth: { sessionTtlMs: 3600_000, secureCookies: false, loginRateLimitMax: 1000 }, media });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    const login = await call("POST", "/api/admin/auth/login", ADMIN);
    assert.equal(login.status, 200);
  });

  after(async () => {
    await new Promise((resolve) => server?.close(resolve) ?? resolve());
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test("uploads need a session and the CSRF token", async () => {
    const saved = { cookie, csrf };
    cookie = "";
    csrf = "";
    assert.equal((await call("POST", "/api/admin/media/uploads", {})).status, 401);
    cookie = saved.cookie;
    assert.equal((await call("POST", "/api/admin/media/uploads", {})).body.error.code, "CSRF_FAILED");
    csrf = saved.csrf;
  });

  test("reports whether uploads are enabled", async () => {
    const res = await call("GET", "/api/admin/media/config");
    assert.deepEqual(res.body.data, { enabled: true, maxBytes: MAX_UPLOAD_BYTES });
  });

  test("signs a single upload without revealing the API secret", async () => {
    const res = await call("POST", "/api/admin/media/uploads", { filename: "hero.jpg" });
    const { fields, uploadUrl } = res.body.data;
    assert.equal(uploadUrl, "https://api.cloudinary.com/v1_1/demo/image/upload");
    assert.match(fields.public_id, /^img_[0-9a-f]{24}$/);
    assert.equal(fields.folder, "gagan-events");
    assert.equal(fields.allowed_formats, "jpg,png,webp,gif,avif");
    assert.equal(fields.api_key, "public-key");
    assert.ok(!/secret/i.test(JSON.stringify(res.body)));
  });

  test("completing checks the upload belongs to the request and exists on Cloudinary", async () => {
    const start = (await call("POST", "/api/admin/media/uploads", {})).body.data;
    const foreign = await call("POST", `/api/admin/media/uploads/${start.id}/complete`, { publicId: "gagan-events/someone-elses-file" });
    assert.equal(foreign.status, 400);
    assert.equal(foreign.body.error.code, "INVALID_UPLOAD");
    const missing = await call("POST", `/api/admin/media/uploads/${start.id}/complete`, { publicId: `gagan-events/${start.fields.public_id}` });
    assert.equal(missing.status, 400);
  });

  test("files over 10 MB on Cloudinary are refused and deleted", async () => {
    const start = (await call("POST", "/api/admin/media/uploads", {})).body.data;
    const { public_id } = storage.browserUpload(start.fields, MAX_UPLOAD_BYTES + 1);
    const res = await call("POST", `/api/admin/media/uploads/${start.id}/complete`, { publicId: public_id });
    assert.equal(res.status, 413);
    assert.ok(storage.destroyed.includes(public_id));
    assert.equal(await Media.exists({ _id: start.id }), null);
  });

  test("replacing or deleting an event's image deletes it from Cloudinary", async () => {
    const a = await upload("hero one.jpg");
    const b = await upload();
    const g = await upload();
    assert.equal(a.filename, "hero one.jpg");
    assert.ok(a.url.startsWith("https://res.cloudinary.com/"));

    const created = await call("POST", "/api/admin/events", eventBody(a.url, { gallery: [g.url] }));
    assert.equal(created.status, 201);
    const id = created.body.data.id;

    // Replace the hero: the old upload goes, the gallery image stays.
    assert.equal((await call("PATCH", `/api/admin/events/${id}`, { heroImage: b.url })).status, 200);
    assert.equal(await Media.exists({ url: a.url }), null);
    assert.ok(await Media.exists({ url: g.url }));

    // Deleting the event removes the rest.
    assert.equal((await call("DELETE", `/api/admin/events/${id}`)).status, 200);
    assert.equal(await Media.countDocuments({ url: { $in: [b.url, g.url] } }), 0);
    assert.equal(storage.files.size, 0);
  });

  test("an image shared by two places is kept until the last one lets go", async () => {
    const shared = await upload();
    const e1 = (await call("POST", "/api/admin/events", eventBody(shared.url))).body.data;
    const cat = (await call("POST", "/api/admin/categories", { name: "Shared cover", image: shared.url })).body.data;

    await call("DELETE", `/api/admin/events/${e1.id}`);
    assert.ok(await Media.exists({ url: shared.url }), "still used by the category");

    const inUse = await call("DELETE", `/api/admin/media/${shared.id}`);
    assert.equal(inUse.status, 409);
    assert.equal(inUse.body.error.code, "MEDIA_IN_USE");

    await call("DELETE", `/api/admin/categories/${cat.id}`);
    assert.equal(await Media.exists({ url: shared.url }), null);
  });

  test("homepage image changes clean up the old upload", async () => {
    const hero = await upload();
    const current = (await call("GET", "/api/admin/site/homepage")).body.data.content;
    assert.equal((await call("PUT", "/api/admin/site/homepage", { ...current, hero: { ...current.hero, image: hero.url } })).status, 200);
    const list = (await call("GET", "/api/admin/media")).body.data;
    assert.deepEqual(list.find((m) => m.id === hero.id).usedBy, [{ type: "site", id: "homepage", label: "Homepage" }]);

    await call("PUT", "/api/admin/site/homepage", { ...current, hero: { ...current.hero, image: "hero-wedding" } });
    assert.equal(await Media.exists({ url: hero.url }), null);
  });

  test("a Cloudinary outage never blocks content changes; the sweep retries", async () => {
    const img = await upload();
    const ev = (await call("POST", "/api/admin/events", eventBody(img.url))).body.data;
    storage.failDestroy = true;
    assert.equal((await call("DELETE", `/api/admin/events/${ev.id}`)).status, 200);
    assert.ok(await Media.exists({ url: img.url }), "kept for retry");
    storage.failDestroy = false;
    assert.equal(await media.sweepOrphans({ olderThanMs: 0 }), 1);
    assert.equal(await Media.exists({ url: img.url }), null);
  });

  test("unfinished uploads are cleaned up, including files that reached Cloudinary", async () => {
    const start = (await call("POST", "/api/admin/media/uploads", {})).body.data;
    const { public_id } = storage.browserUpload(start.fields, 1000); // uploaded, but never completed
    assert.equal(await media.sweepOrphans({ pendingOlderThanMs: 0, olderThanMs: 60_000 }) >= 1, true);
    assert.ok(!storage.files.has(public_id));
    assert.equal(await Media.exists({ _id: start.id }), null);
  });

  test("unused uploads can be deleted from the media library", async () => {
    const img = await upload();
    assert.equal((await call("DELETE", `/api/admin/media/${img.id}`)).status, 200);
    assert.equal(await Media.exists({ url: img.url }), null);
    assert.equal((await call("DELETE", `/api/admin/media/${img.id}`)).status, 404);
  });

  test("pasted URLs and bundled images are never deleted", async () => {
    const before = storage.destroyed.length;
    const ev = (await call("POST", "/api/admin/events", eventBody("https://images.example.com/x.jpg", { gallery: ["theme-garden"] }))).body.data;
    await call("DELETE", `/api/admin/events/${ev.id}`);
    assert.equal(storage.destroyed.length, before);
  });
});
