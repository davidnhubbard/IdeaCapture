import { Router } from "express";
import { pool } from "../db/pool.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ status: "ok", db: "connected" });
  } catch (_err) {
    return res.status(500).json({ status: "error", db: "disconnected" });
  }
});

export default router;

