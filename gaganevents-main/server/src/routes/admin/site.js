import { Router } from "express";
import { SiteContent } from "../../models/SiteContent.js";
import { getHomepage, homepageSchema } from "../../siteContent.js";
import { stringsIn } from "../../services/media.js";

export function createAdminSiteRouter({ notify, media }) {
  const router = Router();

  router.get("/homepage", async (_req, res) => {
    res.json({ data: await getHomepage() });
  });

  router.put("/homepage", async (req, res) => {
    const content = homepageSchema.parse(req.body ?? {});
    const previous = await SiteContent.findOne({ key: "homepage" }, "content").lean();
    const doc = await SiteContent.findOneAndUpdate(
      { key: "homepage" },
      { $set: { content, updatedBy: req.user._id } },
      { upsert: true, new: true },
    ).lean();
    const kept = new Set(stringsIn(doc.content));
    await media.release(stringsIn(previous?.content).filter((url) => !kept.has(url)));
    await notify.contentUpdated({ type: "site" });
    res.json({ data: { content: doc.content, updatedAt: doc.updatedAt } });
  });

  return router;
}
