/**
 * Image uploads and Cloudinary clean-up, against a throwaway MongoDB database
 * and an in-memory stand-in for Cloudinary.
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
import { createMediaService, MAX_UPLOAD_BYTES, sniffImageType } from "../src/services/media.js";

const TEST_URI = process.env.MONGODB_TEST_URI_MEDIA ?? `mongodb://127.0.0.1:27017/gagan-events-media-test-${process.pid}`;

let mongoAvailable = true;
try {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 2500 });
} catch {
  mongoAvailable = false;
}

const ADMIN = { email: "media-owner@example.com", password: "long enough media passphrase" };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);

/** In-memory Cloudinary: records what was uploaded and destroyed. */
function fakeStorage() {
  const files = new Map();
  let n = 0;
  return {
    files,
    destroyed: [],
    failDestroy: false,
    async upload(buffer) {
      const publicId = `gagan-events/test-${++n}`;
      files.set(publicId, buffer.length);
      return { public_id: publicId, secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${publicId}.png`, bytes: buffer.length, width: 10, height: 10, format: "png" };
    },
    async destroy(publicId) {
      if (this.failDestroy) throw new Error("network down");
      this.destroyed.push(publicId);
      files.delete(publicId);
    },
  };
}

describe("Media uploads (Cloudinary)", { skip: !mongoAvailable && "MongoDB not reachable" }, () => {
  let server;
  let baseUrl;
  let cookie = "";
  let csrf = "";
  const storage = fakeStorage();
  const media = createMediaService({ storage, logger: { error() {} } });

  async function call(method, path, body, { headers = {}, raw = false } = {}) {
    const h = { ...(raw ? {} : { "Content-Type": "application/json" }), ...headers };
    if (cookie) h.Cookie = cookie;
    if (csrf) h["X-CSRF-Token"] = csrf;
    const res = await fetch(`${baseUrl}${path}`, { method, headers: h, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const json = await res.json();
    if (json?.data?.csrfToken) csrf = json.data.csrfToken;
    return { status: res.status, body: json };
  }
  const upload = (buf, name = "photo.png") => call("POST", "/api/admin/media", buf, { raw: true, headers: { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(name) } });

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

  test("recognises image types from their bytes", () => {
    assert.equal(sniffImageType(PNG), "png");
    assert.equal(sniffImageType(JPEG), "jpeg");
    assert.equal(sniffImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")), null);
  });

  test("uploads need a session and the CSRF token", async () => {
    const saved = { cookie, csrf };
    cookie = "";
    csrf = "";
    assert.equal((await upload(PNG)).status, 401);
    cookie = saved.cookie;
    assert.equal((await upload(PNG)).body.error.code, "CSRF_FAILED");
    csrf = saved.csrf;
  });

  test("reports whether uploads are enabled", async () => {
    const res = await call("GET", "/api/admin/media/config");
    assert.deepEqual(res.body.data, { enabled: true, maxBytes: MAX_UPLOAD_BYTES });
  });

  test("rejects non-images and files over 10 MB", async () => {
    const bad = await upload(Buffer.from("this is definitely not an image file"), "notes.txt");
    assert.equal(bad.status, 415);
    assert.equal(bad.body.error.code, "UNSUPPORTED_IMAGE");
    const big = await upload(Buffer.concat([PNG, Buffer.alloc(MAX_UPLOAD_BYTES)]));
    assert.equal(big.status, 413);
    assert.equal(big.body.error.code, "FILE_TOO_LARGE");
  });

  test("replacing or deleting an event's image deletes it from Cloudinary", async () => {
    const a = (await upload(PNG, "hero one.png")).body.data;
    const b = (await upload(JPEG)).body.data;
    const g = (await upload(PNG)).body.data;
    assert.equal(a.filename, "hero one.png");
    assert.ok(a.url.startsWith("https://res.cloudinary.com/"));

    const created = await call("POST", "/api/admin/events", eventBody(a.url, { gallery: [g.url] }));
    assert.equal(created.status, 201);
    const id = created.body.data.id;

    // Replace the hero: the old upload goes, the gallery image stays.
    assert.equal((await call("PATCH", `/api/admin/events/${id}`, { heroImage: b.url })).status, 200);
    assert.equal(await Media.exists({ url: a.url }), null);
    assert.ok(!storage.files.has("gagan-events/test-1"));
    assert.ok(storage.files.has("gagan-events/test-3"));

    // Deleting the event removes the rest.
    assert.equal((await call("DELETE", `/api/admin/events/${id}`)).status, 200);
    assert.equal(await Media.countDocuments({ url: { $in: [b.url, g.url] } }), 0);
    assert.ok(!storage.files.has("gagan-events/test-2"));
    assert.ok(!storage.files.has("gagan-events/test-3"));
  });

  test("an image shared by two places is kept until the last one lets go", async () => {
    const shared = (await upload(PNG)).body.data;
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
    const hero = (await upload(PNG)).body.data;
    const current = (await call("GET", "/api/admin/site/homepage")).body.data.content;
    assert.equal((await call("PUT", "/api/admin/site/homepage", { ...current, hero: { ...current.hero, image: hero.url } })).status, 200);
    const list = (await call("GET", "/api/admin/media")).body.data;
    assert.deepEqual(list.find((m) => m.id === hero.id).usedBy, [{ type: "site", id: "homepage", label: "Homepage" }]);

    await call("PUT", "/api/admin/site/homepage", { ...current, hero: { ...current.hero, image: "hero-wedding" } });
    assert.equal(await Media.exists({ url: hero.url }), null);
  });

  test("a Cloudinary outage never blocks content changes; the sweep retries", async () => {
    const img = (await upload(PNG)).body.data;
    const ev = (await call("POST", "/api/admin/events", eventBody(img.url))).body.data;
    storage.failDestroy = true;
    assert.equal((await call("DELETE", `/api/admin/events/${ev.id}`)).status, 200);
    assert.ok(await Media.exists({ url: img.url }), "kept for retry");
    storage.failDestroy = false;
    assert.equal(await media.sweepOrphans({ olderThanMs: 0 }), 1);
    assert.equal(await Media.exists({ url: img.url }), null);
  });

  test("unused uploads can be deleted from the media library", async () => {
    const img = (await upload(PNG)).body.data;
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
