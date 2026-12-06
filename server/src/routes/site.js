import { Router } from "express";
import { getHomepage } from "../siteContent.js";

/** GET /api/site/homepage — editable homepage copy and contact details. */
export function createSiteRouter() {
  const router = Router();
  router.get("/homepage", async (_req, res) => {
    const { content, updatedAt } = await getHomepage();
    res.json({ data: { ...content, updatedAt } });
  });
  return router;
}
