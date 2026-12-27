import { Router } from "express";
import { getAuthUser, requireAdmin, requireAuth } from "../../middleware/auth.js";
import {
  adminStats,
  deleteUser,
  getUser,
  listUsers,
  listUsersSchema,
  updateUser,
  updateUserSchema,
  userIdSchema,
} from "./admin.service.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/stats", async (_req, res) => {
  res.json(await adminStats());
});

adminRouter.get("/users", async (req, res) => {
  res.json(await listUsers(listUsersSchema.parse(req.query)));
});

adminRouter.get("/users/:id", async (req, res) => {
  res.json({ user: await getUser(userIdSchema.parse(req.params).id) });
});

adminRouter.patch("/users/:id", async (req, res) => {
  const { id } = userIdSchema.parse(req.params);
  res.json({ user: await updateUser(getAuthUser(req), id, updateUserSchema.parse(req.body)) });
});

adminRouter.delete("/users/:id", async (req, res) => {
  await deleteUser(getAuthUser(req), userIdSchema.parse(req.params).id);
  res.status(204).end();
});
