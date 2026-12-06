import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { AdminUser } from "../../models/AdminUser.js";
import { HttpError } from "../../errors.js";
import { burnPasswordCheck, hashPassword, passwordProblem, verifyPassword } from "../../auth/password.js";
import { publicUser, requireAuth, requireCsrf, revokeSessions } from "../../auth/session.js";
import { changePasswordBody, loginBody } from "../../adminValidation.js";
import { MongoRateLimitStore } from "../../rateLimitStore.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const INVALID = () => new HttpError(401, "INVALID_CREDENTIALS", "Incorrect e-mail or password.");

export function createAuthRouter({ sessions, loginRateLimitMax }) {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: loginRateLimitMax,
    skipSuccessfulRequests: true,
    store: new MongoRateLimitStore({ prefix: "login" }),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res, _next, options) =>
      res.status(options.statusCode).json({
        error: {
          status: options.statusCode,
          code: "RATE_LIMITED",
          message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
        },
      }),
  });

  router.post("/login", loginLimiter, async (req, res) => {
    const { email, password } = loginBody.parse(req.body ?? {});
    const user = await AdminUser.findOne({ email }).select("+passwordHash +failedLoginCount +lockedUntil");

    if (!user) {
      await burnPasswordCheck(password);
      throw INVALID();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpError(
        423,
        "ACCOUNT_LOCKED",
        "This account is temporarily locked after too many failed sign-ins. Try again in 15 minutes.",
      );
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok || !user.active) {
      if (!ok) {
        const failed = (user.failedLoginCount ?? 0) + 1;
        await AdminUser.updateOne(
          { _id: user._id },
          failed >= MAX_FAILED_ATTEMPTS
            ? { $set: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } }
            : { $set: { failedLoginCount: failed } },
        );
        console.warn(`[auth] Failed sign-in for ${email} from ${req.ip}`);
      }
      // Deactivated accounts get the same answer as a wrong password.
      throw INVALID();
    }

    await AdminUser.updateOne(
      { _id: user._id },
      { $set: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } },
    );
    // Rotate: drop any session this browser already had before issuing a new one.
    if (req.session) await sessions.end(req, res);
    const csrfToken = await sessions.start(req, res, user);
    console.info(`[auth] ${email} signed in from ${req.ip}`);
    res.json({ data: { user: publicUser({ ...user.toObject(), lastLoginAt: new Date() }), csrfToken } });
  });

  router.post("/logout", requireCsrf, async (req, res) => {
    await sessions.end(req, res);
    res.json({ data: { signedOut: true } });
  });

  router.get("/me", requireAuth, (req, res) => {
    res.json({ data: { user: publicUser(req.user), csrfToken: req.session.csrfToken } });
  });

  router.post("/password", requireAuth, requireCsrf, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordBody.parse(req.body ?? {});
    const user = await AdminUser.findById(req.user._id).select("+passwordHash");
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new HttpError(400, "VALIDATION_ERROR", "The request contains invalid values.", [
        { field: "currentPassword", message: "Current password is incorrect" },
      ]);
    }
    const problem = passwordProblem(newPassword, { email: user.email });
    if (problem) {
      throw new HttpError(400, "VALIDATION_ERROR", "The request contains invalid values.", [
        { field: "newPassword", message: problem },
      ]);
    }
    user.passwordHash = await hashPassword(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();
    await revokeSessions(user._id, { exceptSessionId: req.session._id });
    res.json({ data: { updated: true } });
  });

  return router;
}
