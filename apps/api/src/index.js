import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { randomUUID } from "node:crypto";
import { ensureSchema, logErrorEvent, pool } from "./db/pool.js";
import { AppError, mapDbError } from "./lib/errors.js";
import { fail } from "./lib/response.js";
import healthRouter from "./routes/health.js";
import ideasRouter from "./routes/ideas.js";
import refineRouter from "./routes/refine.js";
import transcribeRouter from "./routes/transcribe.js";
import usersRouter from "./routes/users.js";

dotenv.config();

const app = express();
const port = Number(process.env.API_PORT || 4000);
const webOrigin = process.env.WEB_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: webOrigin }));
app.use(express.json({ limit: "25mb" }));
app.use((req, _res, next) => {
  req.requestId = randomUUID();
  next();
});

app.get("/", (_req, res) => {
  res.json({ service: "api", status: "ok" });
});

app.use("/health", healthRouter);
app.use("/refine", refineRouter);
app.use("/transcribe", transcribeRouter);
app.use("/users", usersRouter);
app.use("/ideas", ideasRouter);

app.use((req, _res, next) => {
  next(
    new AppError({
      code: "NOT_FOUND",
      message: "Route not found.",
      status: 404,
      source: "api",
    })
  );
});

app.use(async (err, req, res, _next) => {
  const appError = err instanceof AppError ? err : mapDbError(err) || new AppError({
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
    status: 500,
    source: "unknown",
  });

  await logErrorEvent({
    request_id: req.requestId,
    source: appError.source,
    code: appError.code,
    message: appError.message,
    details: appError.details,
    stack: process.env.APP_DEBUG === "true" ? err?.stack || null : null,
    route: req.originalUrl,
    method: req.method,
    http_status: appError.status,
    idea_id: appError.ideaId,
    version_number: appError.versionNumber,
  });

  return fail(res, req, appError);
});

async function start() {
  await ensureSchema();
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error("Failed to start API:", err);
  pool.end();
  process.exit(1);
});
