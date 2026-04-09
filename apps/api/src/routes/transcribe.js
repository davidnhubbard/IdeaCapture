import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { ok } from "../lib/response.js";
import { transcribeAudioBase64 } from "../services/transcribe-service.js";

const router = Router();

const transcribeSchema = z.object({
  audio_base64: z.string().min(1).max(30_000_000),
  mime_type: z.string().optional().default("audio/webm"),
  language: z.string().optional().default("en"),
});

router.post("/", async (req, res, next) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Invalid transcription payload.",
        status: 400,
        source: "validation",
        details: { fields: parsed.error.flatten().fieldErrors },
      })
    );
  }

  try {
    const result = await transcribeAudioBase64(parsed.data);
    return ok(res, req, result);
  } catch (err) {
    return next(err);
  }
});

export default router;
