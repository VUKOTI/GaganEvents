import { Router } from "express";
import { noStore, requireAuth, requireCsrf, requireRole } from "../../auth/session.js";
import { createAuthRouter } from "./auth.js";
import { createAdminDashboardRouter } from "./dashboard.js";
import { createAdminEventsRouter } from "./events.js";
import { createAdminCategoriesRouter } from "./categories.js";
import { createAdminTestimonialsRouter } from "./testimonials.js";
import { createAdminRatingsRouter } from "./ratings.js";
import { createAdminSiteRouter } from "./site.js";
import { createAdminUsersRouter } from "./users.js";
import { createAdminMediaRouter } from "./media.js";

/**
 * /api/admin — every route except /auth/login requires a signed-in admin or
 * editor; state-changing requests also require the session's CSRF token.
 * Team management is limited to the "admin" role.
 */
export function createAdminRouter({ sessions, notify, media, loginRateLimitMax }) {
  const router = Router();
  router.use(noStore, sessions.load);

  router.use("/auth", createAuthRouter({ sessions, loginRateLimitMax }));

  router.use(requireAuth, requireCsrf);
  router.use("/dashboard", createAdminDashboardRouter());
  router.use("/events", createAdminEventsRouter({ notify, media }));
  router.use("/categories", createAdminCategoriesRouter({ notify, media }));
  router.use("/testimonials", createAdminTestimonialsRouter({ notify }));
  router.use("/ratings", createAdminRatingsRouter({ notify }));
  router.use("/site", createAdminSiteRouter({ notify, media }));
  router.use("/media", createAdminMediaRouter({ media }));
  router.use("/users", requireRole("admin"), createAdminUsersRouter());

  return router;
}
