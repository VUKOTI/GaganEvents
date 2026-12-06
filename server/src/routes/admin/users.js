import { Router } from "express";
import { AdminUser } from "../../models/AdminUser.js";
import { HttpError, notFound } from "../../errors.js";
import { hashPassword, passwordProblem } from "../../auth/password.js";
import { publicUser, revokeSessions } from "../../auth/session.js";
import { createUserBody, objectIdParam, resetPasswordBody, updateUserBody } from "../../adminValidation.js";

const invalid = (field, message) =>
  new HttpError(400, "VALIDATION_ERROR", "The request contains invalid values.", [{ field, message }]);

/** Team management. Mounted behind requireRole("admin"). */
export function createAdminUsersRouter() {
  const router = Router();

  router.get("/", async (_req, res) => {
    const users = await AdminUser.find().sort({ active: -1, role: 1, name: 1 }).lean();
    res.json({ data: users.map(publicUser) });
  });

  router.post("/", async (req, res) => {
    const body = createUserBody.parse(req.body ?? {});
    const problem = passwordProblem(body.password, { email: body.email });
    if (problem) throw invalid("password", problem);
    const user = await AdminUser.create({
      email: body.email,
      name: body.name,
      role: body.role,
      passwordHash: await hashPassword(body.password),
      passwordChangedAt: new Date(),
    });
    console.info(`[auth] ${req.user.email} created ${body.role} account ${body.email}`);
    res.status(201).json({ data: publicUser(user.toObject()) });
  });

  router.patch("/:id", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const body = updateUserBody.parse(req.body ?? {});
    const target = await AdminUser.findById(id).lean();
    if (!target) throw notFound("Team member not found.");

    const isSelf = String(target._id) === String(req.user._id);
    if (isSelf && body.active === false) throw invalid("active", "You can't deactivate your own account.");
    if (isSelf && body.role && body.role !== target.role) throw invalid("role", "You can't change your own role.");

    const losesAdmin = target.role === "admin" && target.active && (body.role === "editor" || body.active === false);
    if (losesAdmin && (await AdminUser.countDocuments({ role: "admin", active: true })) <= 1) {
      throw new HttpError(409, "LAST_ADMIN", "At least one active admin is required.");
    }

    const user = await AdminUser.findByIdAndUpdate(id, { $set: body }, { new: true, runValidators: true }).lean();
    if (body.active === false) await revokeSessions(user._id);
    res.json({ data: publicUser(user) });
  });

  router.post("/:id/password", async (req, res) => {
    const { id } = objectIdParam.parse(req.params);
    const { password } = resetPasswordBody.parse(req.body ?? {});
    const user = await AdminUser.findById(id).select("+passwordHash");
    if (!user) throw notFound("Team member not found.");
    const problem = passwordProblem(password, { email: user.email });
    if (problem) throw invalid("password", problem);
    user.passwordHash = await hashPassword(password);
    user.passwordChangedAt = new Date();
    user.set({ failedLoginCount: 0, lockedUntil: null });
    await user.save();
    await revokeSessions(user._id, { exceptSessionId: String(user._id) === String(req.user._id) ? req.session._id : undefined });
    console.info(`[auth] ${req.user.email} reset the password for ${user.email}`);
    res.json({ data: { updated: true } });
  });

  return router;
}
