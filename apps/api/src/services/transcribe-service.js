import { AppError } from "../lib/errors.js";

const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const OPENAI_API_BASE = (process.env.OPENAI_API_BASE || "https://api.openai.com/v1").trim();
const OPENAI_TRANSCRIBE_MODEL = (process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe").trim();

export async function transcribeAudioBase64({ audio_base64, mime_type = "audio/webm", language = "en" }) {
  if (!OPENAI_API_KEY) {
    throw new AppError({
      code: "LLM_UNAVAILABLE",
      message: "Transcription is not configured. Missing OPENAI_API_KEY.",
      status: 503,
      source: "llm",
    });
  }

  try {
    let buffer;
    try {
      buffer = Buffer.from(audio_base64, "base64");
    } catch (_err) {
      throw new AppError({
        code: "VALIDATION_FAILED",
        message: "Audio payload is not valid base64.",
        status: 400,
        source: "validation",
      });
    }

    if (!buffer || buffer.length === 0) {
      throw new AppError({
        code: "VALIDATION_FAILED",
        message: "Audio payload is empty.",
        status: 400,
        source: "validation",
      });
    }

    const ext = guessExtension(mime_type);
    const blob = new Blob([buffer], { type: mime_type || "audio/webm" });
    const form = new FormData();
    form.append("file", blob, `capture.${ext}`);
    form.append("model", OPENAI_TRANSCRIBE_MODEL);
    form.append("language", String(language || "en"));

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch(`${OPENAI_API_BASE.replace(/\/$/, "")}/audio/transcriptions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new AppError({
          code: "LLM_UNAVAILABLE",
          message: "Transcription provider unavailable.",
          status: 503,
          source: "llm",
        });
      }

      const payload = await response.json();
      const transcript = String(payload?.text || "").trim();
      if (!transcript) {
        throw new AppError({
          code: "LLM_BAD_RESPONSE",
          message: "No transcript returned from provider.",
          status: 502,
          source: "llm",
        });
      }

      return {
        transcript,
        model_info: {
          provider: "openai",
          model: OPENAI_TRANSCRIBE_MODEL,
        },
      };
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError({
      code: "LLM_UNAVAILABLE",
      message: "Transcription provider request failed.",
      status: 503,
      source: "llm",
      details: { reason: err?.message || "unknown" },
    });
  }
}

function guessExtension(mimeType) {
  const t = String(mimeType || "").toLowerCase();
  if (t.includes("webm")) return "webm";
  if (t.includes("mp4")) return "m4a";
  if (t.includes("mpeg")) return "mp3";
  if (t.includes("wav")) return "wav";
  return "webm";
}
