import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError } from "../errors.js";
import { Session } from "../models/Session.js";
import { AdminUser } from "../models/AdminUser.js";

export const SESSION_COOKIE = "ge_admin_session";
const COOKIE_PATH = "/api";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch {
      /* ignore malformed cookie */
    }
  }
  return out;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ""));
  const y = Buffer.from(String(b ?? ""));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

export function publicUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
  };
}

/** Session cookie / store helpers bound to the configured TTL and cookie security. */
export function createSessionManager({ sessionTtlMs, secureCookies }) {
  const cookieOptions = {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "strict",
    path: COOKIE_PATH,
  };

  async function start(req, res, user) {
    const token = randomBytes(32).toString("base64url");
    const csrfToken = randomBytes(24).toString("base64url");
    await Session.create({
      tokenHash: sha256(token),
      user: user._id,
      csrfToken,
      expiresAt: new Date(Date.now() + sessionTtlMs),
      ip: req.ip ?? "",
      userAgent: String(req.get("user-agent") ?? "").slice(0, 300),
    });
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: sessionTtlMs });
    return csrfToken;
  }

  async function end(req, res) {
    if (req.session) await Session.deleteOne({ _id: req.session._id });
    res.clearCookie(SESSION_COOKIE, cookieOptions);
  }

  /** Attach req.session / req.user when a valid session cookie is present. */
  async function load(req, res, next) {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (!token) return next();

    const session = await Session.findOne({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } }).lean();
    if (!session) {
      res.clearCookie(SESSION_COOKIE, cookieOptions);
      return next();
    }
    const user = await AdminUser.findById(session.user).lean();
    if (!user || !user.active) {
      await Session.deleteOne({ _id: session._id });
      res.clearCookie(SESSION_COOKIE, cookieOptions);
      return next();
    }

    req.session = session;
    req.user = user;
    if (Date.now() - new Date(session.lastSeenAt).getTime() > TOUCH_INTERVAL_MS) {
      Session.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } }).catch(() => {});
    }
    next();
  }

  return { start, end, load, cookieOptions };
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue."));
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue."));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, "FORBIDDEN", "You don't have permission to do that."));
    }
    next();
  };
}

/**
 * CSRF protection for state-changing admin requests: the per-session token
 * (returned by /login and /me, kept in memory by the admin app) must be sent
 * in the X-CSRF-Token header. Combined with SameSite=Strict cookies.
 */
export function requireCsrf(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (!req.session || !safeEqual(req.get("x-csrf-token"), req.session.csrfToken)) {
    return next(new HttpError(403, "CSRF_FAILED", "Your session token is missing or out of date. Please reload the page."));
  }
  next();
}

/** Admin responses contain private data and must never be cached. */
export function noStore(_req, res, next) {
  res.set("Cache-Control", "no-store");
  next();
}

/** Sign the user out everywhere (e.g. after a password change or deactivation). */
export async function revokeSessions(userId, { exceptSessionId } = {}) {
  const filter = { user: userId };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  await Session.deleteMany(filter);
}
