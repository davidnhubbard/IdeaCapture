import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(240),
});

router.get("/", async (_req, res) => {
  const result = await pool.query(
    "SELECT id, name, email, created_at FROM users ORDER BY created_at DESC LIMIT 50"
  );
  return res.json({ users: result.rows });
});

router.post("/", async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  try {
    const { name, email } = parsed.data;
    const result = await pool.query(
      "INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id, name, email, created_at",
      [name, email]
    );
    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    if (err?.code === "23505") {
      return res.status(409).json({ error: "Email already exists" });
    }
    return res.status(500).json({ error: "Failed to create user" });
  }
});

export default router;

