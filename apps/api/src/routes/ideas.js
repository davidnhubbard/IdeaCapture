import { Router } from "express";
import { z } from "zod";
import {
  createIdeaWithVersion,
  deleteIdeaById,
  getIdeaById,
  listIdeas,
  updateIdeaWithVersion,
} from "../repositories/ideas-repository.js";
import { AppError, mapDbError } from "../lib/errors.js";
import { ok } from "../lib/response.js";

const router = Router();

const ideaPayloadSchema = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  category: z.string().trim().min(1),
  tags: z.array(z.string().trim().min(1)).default([]),
  raw_text: z.string().trim().min(1),
  refined_text: z.string().trim().min(1),
});

const ideaIdSchema = z.object({
  id: z.string().uuid(),
});

const listQuerySchema = z.object({
  q: z.string().optional().default(""),
  category: z.string().optional().default(""),
  tag: z.string().optional().default(""),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

router.get("/", async (req, res, next) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Invalid list query parameters.",
        status: 400,
        source: "validation",
        details: { fields: parsed.error.flatten().fieldErrors },
      })
    );
  }

  try {
    const items = await listIdeas(parsed.data);
    return ok(res, req, {
      items,
      pagination: {
        limit: parsed.data.limit,
        offset: parsed.data.offset,
        count: items.length,
      },
    });
  } catch (err) {
    const mapped = mapDbError(err);
    return next(mapped || err);
  }
});

router.post("/", async (req, res, next) => {
  const parsed = ideaPayloadSchema.safeParse(req.body);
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
    const result = await createIdeaWithVersion(parsed.data);
    return ok(
      res,
      req,
      {
        idea_id: result.idea.id,
        version_number: result.version_number,
        idea: result.idea,
      },
      201
    );
  } catch (err) {
    const mapped = mapDbError(err);
    return next(mapped || err);
  }
});

router.get("/:id", async (req, res, next) => {
  const idParsed = ideaIdSchema.safeParse(req.params);
  if (!idParsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Idea id must be a valid UUID.",
        status: 400,
        source: "validation",
      })
    );
  }

  try {
    const idea = await getIdeaById(idParsed.data.id);
    if (!idea) {
      return next(
        new AppError({
          code: "NOT_FOUND",
          message: "Idea not found.",
          status: 404,
          source: "api",
        })
      );
    }
    return ok(res, req, { idea });
  } catch (err) {
    const mapped = mapDbError(err);
    return next(mapped || err);
  }
});

router.put("/:id", async (req, res, next) => {
  const idParsed = ideaIdSchema.safeParse(req.params);
  if (!idParsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Idea id must be a valid UUID.",
        status: 400,
        source: "validation",
      })
    );
  }

  const bodyParsed = ideaPayloadSchema.safeParse(req.body);
  if (!bodyParsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Input validation failed.",
        status: 400,
        source: "validation",
        details: { fields: bodyParsed.error.flatten().fieldErrors },
      })
    );
  }

  try {
    const result = await updateIdeaWithVersion(idParsed.data.id, bodyParsed.data);
    if (!result) {
      return next(
        new AppError({
          code: "NOT_FOUND",
          message: "Idea not found.",
          status: 404,
          source: "api",
        })
      );
    }
    return ok(res, req, {
      idea_id: result.idea.id,
      version_number: result.version_number,
      idea: result.idea,
    });
  } catch (err) {
    const mapped = mapDbError(err);
    return next(mapped || err);
  }
});

router.delete("/:id", async (req, res, next) => {
  const idParsed = ideaIdSchema.safeParse(req.params);
  if (!idParsed.success) {
    return next(
      new AppError({
        code: "VALIDATION_FAILED",
        message: "Idea id must be a valid UUID.",
        status: 400,
        source: "validation",
      })
    );
  }

  try {
    const deleted = await deleteIdeaById(idParsed.data.id);
    if (!deleted) {
      return next(
        new AppError({
          code: "NOT_FOUND",
          message: "Idea not found.",
          status: 404,
          source: "api",
        })
      );
    }
    return ok(res, req, { deleted: true, idea_id: deleted.id });
  } catch (err) {
    const mapped = mapDbError(err);
    return next(mapped || err);
  }
});

export default router;
