import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { ok } from "../lib/response.js";
import { refineIdea } from "../services/refine-service.js";

const router = Router();

const refineSchema = z.object({
  raw_text: z.string().trim().min(1).max(20000),
  current_refined_text: z.string().optional().default(""),
  instruction: z.string().optional().default(""),
  style: z.literal("medium"),
});

router.post("/", async (req, res, next) => {
  const parsed = refineSchema.safeParse(req.body);
  if (!parsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Input validation failed.",
        status: 400,
        source: "validation",
        details: { fields: parsed.error.flatten().fieldErrors },
      })
    );
  }

  try {
    const result = await refineIdea(parsed.data);
    return ok(res, req, result, 200);
  } catch (err) {
    return next(err);
  }
});

export default router;
